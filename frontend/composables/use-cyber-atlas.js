// Composable driving the Cyber Archetype Atlas page: runs a participatory
// 4-step sequential trait check (Route -> Stance -> Rig -> Craft) combining
// homepage persona snapshots, Cloudflare trace, and permission-free local
// browser probes, automatically reveals the visitor's archetype once all four
// checks complete, and keeps the field-guide detail dialog synced with `?q=`.
// Missing homepage tests run through use-home-tests.js, with the store the
// page passes in.
// Sends the page's GA funnel events (start, steps, reveal, detail opens).

import { computed, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ATLAS_AXES, CYBER_ARCHETYPES, findArchetype } from '../data/cyber-atlas.js';
import { trackEvent } from '../utils/analytics.js';
import { observeBrowser } from '../utils/persona/observe-browser.js';
import { probeTrace } from '../utils/persona/probe-server.js';
import { probeCosmeticAdblock, runCyberAtlasProbes } from '../utils/features/cyber-atlas/probes.js';
import { evaluateArchetype } from '../utils/features/cyber-atlas/scorer.js';
import { useHomeTests } from './use-home-tests.js';
import { usePersonaSnapshots } from './use-persona-collector.js';
import { useCollectedReport } from './use-report-collector.js';
import { useActiveValue, useRouteActive } from './use-route-active.js';

const STEP_MIN_BEAT_MS = 220;

const DEFAULT_PROBERS = { observeBrowser, probeTrace, runCyberAtlasProbes, probeCosmeticAdblock };

const waitBeat = () => new Promise((resolve) => setTimeout(resolve, STEP_MIN_BEAT_MS));

export const normalizeArchetypeCode = (raw) => findArchetype(raw)?.code ?? '';

// The query that shows `code` in the detail dialog ('' closes it), or null
// when nothing is to be written: already there, or the route is no longer
// the Atlas page (its dialog closes after the route has moved on).
export const detailQueryFor = (route, code) => {
    if (route?.name !== 'tool' || route.params?.slug !== 'cyberatlas') return null;
    const query = route.query ?? {};
    if (code) return normalizeArchetypeCode(query.q) === code ? null : { ...query, q: code };
    if (!('q' in query)) return null;
    const rest = { ...query };
    delete rest.q;
    return rest;
};

// One run in flight at a time: `cached()` returns `{ value }` once the result
// is final, otherwise callers share the pending `run()`; `run` owns its own
// error policy (what a failure stores, and so whether it is retried).
export const singleFlight = ({ cached, run }) => {
    let pending = null;
    return async () => {
        const hit = cached();
        if (hit) return hit.value;
        pending ??= run().finally(() => {
            pending = null;
        });
        return pending;
    };
};

export const useCyberAtlas = ({
    store,
    route = useRoute(),
    router = useRouter(),
    homeTests = useHomeTests({ slug: 'cyberatlas', store }),
    probers = DEFAULT_PROBERS,
}) => {
    const { snapshots, missingSources } = usePersonaSnapshots();
    const { runMissingHomeTests } = homeTests;
    // The report collector's IP section carries each card's anonymity code,
    // which the persona snapshot does not.
    const { sections: reportSections } = useCollectedReport();
    const anonymityByIp = computed(() => Object.fromEntries(
        (reportSections.ipinfo?.cards ?? [])
            .filter((card) => card.anonymity)
            .map((card) => [card.ip, card.anonymity]),
    ));

    // --- Local browser & trace warm-up --------------------------------------

    const localProbes = ref(null);
    const traceResult = ref(null);
    const browserResult = ref(null);
    const traceAttempted = ref(false);
    // Cosmetic bait verdict, null until its own (longer) wait ends.
    const adblockHidden = ref(null);

    const ensureBrowser = () => {
        if (!browserResult.value) {
            browserResult.value = probers.observeBrowser();
        }
        return browserResult.value;
    };

    // Trace: one attempt only — a failure is final too.
    const ensureTrace = singleFlight({
        cached: () => (traceAttempted.value ? { value: traceResult.value } : null),
        run: () => probers.probeTrace()
            .then((result) => {
                traceResult.value = result;
                traceAttempted.value = true;
                return result;
            })
            .catch(() => {
                traceAttempted.value = true;
                return null;
            }),
    });

    // Local probes: cached once they resolve; a failure is retried next call.
    const ensureLocalProbes = singleFlight({
        cached: () => (localProbes.value ? { value: localProbes.value } : null),
        run: () => probers.runCyberAtlasProbes()
            .then((result) => {
                localProbes.value = result;
                return result;
            })
            .catch(() => null),
    });

    // Cosmetic bait: cached once it resolves to a verdict.
    const ensureCosmetic = singleFlight({
        cached: () => (adblockHidden.value !== null ? { value: adblockHidden.value } : null),
        run: () => probers.probeCosmeticAdblock().then((hidden) => {
            adblockHidden.value = hidden;
            return hidden;
        }),
    });

    // Quietly warm up local observations on setup so step clicks stay snappy;
    // the bait check runs beside the rest and only the Stance step waits on it.
    ensureBrowser();
    ensureLocalProbes();
    ensureCosmetic();
    ensureTrace();

    // --- Sequential 4-step trait check --------------------------------------

    const unlockedSteps = reactive({
        route: false,
        stance: false,
        rig: false,
        craft: false,
    });

    const runningStep = ref('');

    const activeStepKey = computed(() => (
        ATLAS_AXES.find((axis) => !unlockedSteps[axis.key])?.key ?? ''
    ));

    const runMissingHomeChecks = () => {
        const missing = missingSources.value;
        if (missing.length > 0) trackEvent('CyberAtlas', 'HomeChecksRun', String(missing.length));
        return runMissingHomeTests(missing);
    };

    const unlockStep = (axisKey) => {
        unlockedSteps[axisKey] = true;
        trackEvent('CyberAtlas', 'StepDone', axisKey);
    };

    const checkStep = async (axisKey) => {
        if (runningStep.value || axisKey !== activeStepKey.value) return;
        runningStep.value = axisKey;
        // The first axis's run is the one that starts the check sequence.
        if (axisKey === ATLAS_AXES[0].key) trackEvent('Section', 'StartClick', 'CyberAtlas');
        trackEvent('CyberAtlas', 'StepClick', axisKey);
        try {
            if (axisKey === 'route') {
                const runRouteWork = async () => {
                    ensureBrowser();
                    await Promise.allSettled([
                        runMissingHomeChecks(),
                        ensureTrace(),
                        ensureLocalProbes(),
                    ]);
                };
                await Promise.all([runRouteWork(), waitBeat()]);
                if (missingSources.value.length === 0 && localProbes.value) {
                    unlockStep('route');
                }
            } else if (axisKey in unlockedSteps) {
                const runLocalWork = async () => {
                    ensureBrowser();
                    await Promise.all([
                        ensureLocalProbes(),
                        axisKey === 'stance' ? ensureCosmetic() : null,
                    ]);
                };
                await Promise.all([runLocalWork(), waitBeat()]);
                if (localProbes.value && (axisKey !== 'stance' || adblockHidden.value !== null)) {
                    unlockStep(axisKey);
                }
            }
        } finally {
            runningStep.value = '';
        }
    };

    // --- Internal full evaluation & gated reveal ----------------------------

    const fullEvaluation = computed(() => {
        if (missingSources.value.length > 0 || !localProbes.value) return null;
        const probes = localProbes.value;
        return evaluateArchetype({
            snapshots,
            trace: traceResult.value,
            browser: browserResult.value,
            anonymityByIp: anonymityByIp.value,
            localProbes: adblockHidden.value === null
                ? probes
                : { ...probes, privacy: { ...probes.privacy, adblockCosmeticHidden: adblockHidden.value } },
        });
    });

    const stepItems = computed(() => ATLAS_AXES.map((axis, idx) => {
        const unlocked = Boolean(unlockedSteps[axis.key]);
        const status = unlocked
            ? 'unlocked'
            : (axis.key === activeStepKey.value ? 'active' : 'locked');
        const axisEval = unlocked ? fullEvaluation.value?.axes?.[axis.key] ?? null : null;

        return {
            index: idx + 1,
            key: axis.key,
            low: axis.low,
            high: axis.high,
            status,
            running: runningStep.value === axis.key,
            needsHomeChecks: axis.key === 'route' && missingSources.value.length > 0,
            result: axisEval
                ? {
                    letter: axisEval.letter,
                    pct: axisEval.pct,
                    score: axisEval.score,
                    isHigh: axisEval.isHigh,
                    signals: axisEval.signals,
                }
                : null,
        };
    }));

    const unlockedCount = computed(() => ATLAS_AXES.reduce(
        (count, axis) => count + (unlockedSteps[axis.key] ? 1 : 0),
        0,
    ));

    const allStepsUnlocked = computed(() => (
        unlockedCount.value === ATLAS_AXES.length && Boolean(fullEvaluation.value)
    ));

    const collectedLetters = computed(() => stepItems.value.map((item) => ({
        key: item.key,
        letter: item.result?.letter ?? '?',
        unlocked: Boolean(item.result),
    })));

    const revealedEvaluation = computed(() => (allStepsUnlocked.value ? fullEvaluation.value : null));

    // Once per instance: a kept-alive page reveals at most once in GA.
    let revealTracked = false;
    watch(revealedEvaluation, (evaluation) => {
        if (!evaluation || revealTracked) return;
        revealTracked = true;
        trackEvent('CyberAtlas', 'Revealed', evaluation.code);
    });

    // --- Field-guide detail dialog synced with `?q=` ------------------------

    const inspectedCode = ref('');

    const active = useRouteActive();
    const sharedQuery = useActiveValue(() => route.query.q, { pathOf: () => route.path, active });

    watch(sharedQuery, (raw) => {
        inspectedCode.value = normalizeArchetypeCode(raw);
    }, { immediate: true });

    const syncDetailQuery = (code) => {
        const query = active.value ? detailQueryFor(route, code) : null;
        if (query) router.replace({ query });
    };

    const showArchetypeDetail = (code) => {
        const normalized = normalizeArchetypeCode(code);
        if (!normalized) return '';
        inspectedCode.value = normalized;
        syncDetailQuery(normalized);
        return normalized;
    };

    // A field-guide pick; stepping through the dialog and `?q=` are not tracked.
    const openArchetypeDetail = (code) => {
        const opened = showArchetypeDetail(code);
        if (opened) trackEvent('CyberAtlas', 'DetailOpen', opened);
    };

    const closeArchetypeDetail = () => {
        inspectedCode.value = '';
        syncDetailQuery('');
    };

    const stepArchetypeDetail = (delta) => {
        const idx = CYBER_ARCHETYPES.findIndex((item) => item.code === inspectedCode.value);
        if (idx < 0) return;
        const nextIndex = (idx + delta + CYBER_ARCHETYPES.length) % CYBER_ARCHETYPES.length;
        const next = CYBER_ARCHETYPES[nextIndex];
        if (next) showArchetypeDetail(next.code);
    };

    return {
        stepItems,
        unlockedCount,
        collectedLetters,
        checkStep,
        revealedEvaluation,
        inspectedCode,
        openArchetypeDetail,
        closeArchetypeDetail,
        stepArchetypeDetail,
    };
};
