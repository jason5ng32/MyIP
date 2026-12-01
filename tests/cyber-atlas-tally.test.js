// Specs for the Cyber Atlas tally's front-end side: the shared code list in
// step with the archetype registry, the archetype rarity, and the per-browser
// report dedupe and its release.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ARCHETYPE_CODES } from '../common/codes/cyber-atlas.js';
import { CYBER_ARCHETYPES } from '../frontend/data/cyber-atlas.js';
import { archetypeRarity, formatRarity } from '../frontend/utils/features/cyber-atlas/rarity.js';
import {
    TALLY_REPORT_TTL_MS,
    TALLY_STORAGE_KEY,
    claimTallyReport,
    liveTallyReports,
    releaseTallyReport,
} from '../frontend/utils/features/cyber-atlas/tally-reports.js';

const memoryStorage = (initial = {}) => {
    const data = new Map(Object.entries(initial));
    return {
        data,
        getItem: (key) => (data.has(key) ? data.get(key) : null),
        setItem: (key, value) => { data.set(key, String(value)); },
    };
};

const tallyOf = (total, counts) => ({
    total,
    counts: Object.fromEntries(ARCHETYPE_CODES.map((code) => [code, counts[code] ?? 0])),
});

describe('cyber-atlas archetype codes', () => {
    it('match the registry codes, in order, frozen', () => {
        assert.deepEqual([...ARCHETYPE_CODES], CYBER_ARCHETYPES.map((item) => item.code));
        assert.equal(ARCHETYPE_CODES.length, 16);
        assert.ok(Object.isFrozen(ARCHETYPE_CODES));
    });
});

describe('cyber-atlas archetypeRarity', () => {
    it('starts every archetype at 1 / 16 with no results', () => {
        assert.equal(archetypeRarity(tallyOf(0, {}), 'RSHT'), 1 / 16);
        assert.equal(archetypeRarity(tallyOf(1, { RSHT: 1 }), 'RSHT'), 2 / 17);
    });

    it('smooths every archetype by one result', () => {
        assert.equal(archetypeRarity(tallyOf(500, { RSHT: 99 }), 'RSHT'), 100 / 516);
        assert.equal(archetypeRarity(tallyOf(500, { RSHT: 99 }), 'NOLV'), 1 / 516);
        assert.equal(archetypeRarity(tallyOf(984, { ROHT: 984 }), 'ROHT'), 985 / 1000);
    });

    it('is null for an unknown code', () => {
        const tally = tallyOf(1000, { RSHT: 10 });
        for (const code of ['XXXX', 'rsht', '', undefined, 'constructor']) {
            assert.equal(archetypeRarity(tally, code), null, String(code));
        }
    });

    it('is null for a malformed answer', () => {
        const bad = [
            null, undefined, 'x', [], {},
            { total: 1000 },
            { total: 1000, counts: null },
            { total: 1000, counts: [] },
            { total: '1000', counts: { RSHT: 1 } },
            { total: 1000, counts: { RSHT: '1' } },
            { total: 1000, counts: { RSHT: -1 } },
            { total: 1000, counts: { RSHT: 1.5 } },
            { total: 1000.5, counts: { RSHT: 1 } },
            { total: 1000, counts: { RSHT: 1001 } },
            { total: 1000, counts: { NOLV: 1 } },
        ];
        for (const tally of bad) assert.equal(archetypeRarity(tally, 'RSHT'), null, JSON.stringify(tally));
    });

    it('formats as a locale percent with up to one decimal', () => {
        assert.equal(formatRarity(100 / 516, 'en'), '19.4%');
        assert.equal(formatRarity(0.05, 'en'), '5%');
        assert.equal(formatRarity(100 / 516, 'fr'), Intl.NumberFormat('fr', { style: 'percent', maximumFractionDigits: 1 }).format(100 / 516));
        assert.equal(formatRarity(0.05, 'not a locale!'), '5.0%');
    });
});

describe('cyber-atlas tally report dedupe', () => {
    const NOW = 1_800_000_000_000;

    it('claims a code once per window, recording it first', () => {
        const storage = memoryStorage();
        assert.equal(claimTallyReport(storage, 'RSHT', NOW), true);
        assert.deepEqual(JSON.parse(storage.getItem(TALLY_STORAGE_KEY)), { RSHT: NOW });
        assert.equal(claimTallyReport(storage, 'RSHT', NOW + 1000), false);
        assert.equal(claimTallyReport(storage, 'NOLV', NOW + 1000), true);
        assert.equal(claimTallyReport(storage, 'RSHT', NOW + TALLY_REPORT_TTL_MS - 1), false);
        assert.equal(claimTallyReport(storage, 'RSHT', NOW + TALLY_REPORT_TTL_MS), true);
        assert.equal(JSON.parse(storage.getItem(TALLY_STORAGE_KEY)).RSHT, NOW + TALLY_REPORT_TTL_MS);
    });

    it('prunes expired, future-dated, unknown and malformed entries', () => {
        const stored = {
            RSHT: NOW - 1000,
            NOLV: NOW - TALLY_REPORT_TTL_MS,
            ROHT: NOW + 60_000,
            XXXX: NOW,
            NSHT: 'yesterday',
        };
        assert.deepEqual(liveTallyReports(stored, NOW), { RSHT: NOW - 1000 });
        for (const raw of [null, 'x', [], 42]) assert.deepEqual(liveTallyReports(raw, NOW), {});

        const storage = memoryStorage({ [TALLY_STORAGE_KEY]: JSON.stringify(stored) });
        assert.equal(claimTallyReport(storage, 'RSHT', NOW), false);
        assert.deepEqual(JSON.parse(storage.getItem(TALLY_STORAGE_KEY)), { RSHT: NOW - 1000 });
    });

    it('starts over from an unparseable value', () => {
        const storage = memoryStorage({ [TALLY_STORAGE_KEY]: '{not json' });
        assert.equal(claimTallyReport(storage, 'RSHT', NOW), true);
        assert.deepEqual(JSON.parse(storage.getItem(TALLY_STORAGE_KEY)), { RSHT: NOW });
    });

    it('never claims without usable storage or for an unknown code', () => {
        assert.equal(claimTallyReport(null, 'RSHT', NOW), false);
        const throwing = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
        assert.equal(claimTallyReport(throwing, 'RSHT', NOW), false);
        const readOnly = { getItem: () => null, setItem: () => { throw new Error('quota'); } };
        assert.equal(claimTallyReport(readOnly, 'RSHT', NOW), false);
        const storage = memoryStorage();
        assert.equal(claimTallyReport(storage, 'XXXX', NOW), false);
        assert.equal(storage.data.size, 0);
    });
});

describe('cyber-atlas tally report release', () => {
    const NOW = 1_800_000_000_000;

    it('gives a claim back so the code may report again, keeping the others', () => {
        const storage = memoryStorage();
        claimTallyReport(storage, 'RSHT', NOW);
        claimTallyReport(storage, 'NOLV', NOW);
        releaseTallyReport(storage, 'RSHT');
        assert.deepEqual(JSON.parse(storage.getItem(TALLY_STORAGE_KEY)), { NOLV: NOW });
        assert.equal(claimTallyReport(storage, 'RSHT', NOW + 1000), true);
        assert.equal(claimTallyReport(storage, 'NOLV', NOW + 1000), false);
    });

    it('writes nothing for a code it does not hold or a value it cannot read', () => {
        const storage = memoryStorage({ [TALLY_STORAGE_KEY]: JSON.stringify({ NOLV: NOW }) });
        for (const code of ['RSHT', 'constructor', undefined]) releaseTallyReport(storage, code);
        assert.equal(storage.getItem(TALLY_STORAGE_KEY), JSON.stringify({ NOLV: NOW }));
        const corrupt = memoryStorage({ [TALLY_STORAGE_KEY]: '{not json' });
        releaseTallyReport(corrupt, 'RSHT');
        assert.equal(corrupt.getItem(TALLY_STORAGE_KEY), '{not json');
    });

    it('tolerates missing or unusable storage', () => {
        assert.doesNotThrow(() => releaseTallyReport(null, 'RSHT'));
        const throwing = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
        assert.doesNotThrow(() => releaseTallyReport(throwing, 'RSHT'));
        const readOnly = {
            getItem: () => JSON.stringify({ RSHT: NOW }),
            setItem: () => { throw new Error('quota'); },
        };
        assert.doesNotThrow(() => releaseTallyReport(readOnly, 'RSHT'));
    });
});
