// Cyber Atlas tally, with user storage only: reports the revealed archetype
// once (deduped per browser by utils/features/cyber-atlas/tally-reports.js,
// the claim given back when the report fails), then reads its rarity (null
// on any failure).

import { computed, ref, watch } from 'vue';
import { useMainStore } from '../store.js';
import { fetchWithTimeout } from '../utils/fetch-with-timeout.js';
import { claimTallyReport, releaseTallyReport } from '../utils/features/cyber-atlas/tally-reports.js';
import { archetypeRarity } from '../utils/features/cyber-atlas/rarity.js';

const TALLY_URL = '/api/cyberatlas/tally';

// Merely touching localStorage throws in some privacy modes.
const browserStorage = () => {
    try {
        return globalThis.localStorage ?? null;
    } catch {
        return null;
    }
};

const reportArchetype = async (storage, code) => {
    if (!claimTallyReport(storage, code)) return;
    try {
        const res = await fetchWithTimeout(TALLY_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
    } catch (err) {
        releaseTallyReport(storage, code);
        console.warn('Cyber Atlas tally report failed', err);
    }
};

const readRarity = async (code) => {
    try {
        const res = await fetchWithTimeout(TALLY_URL);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return archetypeRarity(await res.json(), code);
    } catch (err) {
        console.warn('Cyber Atlas tally read failed', err);
        return null;
    }
};

// `evaluation`: the revealed evaluation ref (null until reveal). Runs once per
// instance. `store` / `storage` default to the app's own.
export const useCyberAtlasTally = (evaluation, { store = useMainStore(), storage = browserStorage() } = {}) => {
    const result = ref(null);
    let started = false;

    watch([() => evaluation.value?.code, () => store.capabilities.userStorage], async ([code, enabled]) => {
        if (!code || !enabled || started) return;
        started = true;
        await reportArchetype(storage, code);
        result.value = { code, rarity: await readRarity(code) };
    }, { immediate: true });

    // Only for the archetype it was read for.
    return computed(() => (result.value && result.value.code === evaluation.value?.code ? result.value.rarity : null));
};
