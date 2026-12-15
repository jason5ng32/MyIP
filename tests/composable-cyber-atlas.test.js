// Tests for the step workflow of frontend/composables/use-cyber-atlas.js:
// steps unlock in order, one at a time; a failed step stays locked and can be
// retried; the archetype is revealed after the fourth step only. The probes,
// the homepage tests, the route and the router are injected; the homepage
// snapshots arrive through the real persona collector. The steps' minimum
// beat runs on mocked timers.

import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import { effectScope, nextTick, reactive } from 'vue';
import { emitAppEvent } from '../frontend/utils/app-events.js';
import { resetPersonaSnapshots, useAppPersonaCollector } from '../frontend/composables/use-persona-collector.js';
import { useCyberAtlas } from '../frontend/composables/use-cyber-atlas.js';

const STEPS = ['route', 'stance', 'rig', 'craft'];

// A light, stock setup; with the home connection and the ad blocker below: NSLV.
const LOCAL_PROBES = {
    screen: { physicalWidth: 1366, refreshHz: 60, gamut: 'srgb', hdr: false, finePointer: true, touchPoints: 0 },
    hardware: { cores: 4, gpuTier: 'low', isMobileOS: false },
    privacy: { gpc: false, dnt: false, cookiesEnabled: true, canvasRandomized: false, webglMasked: false },
    craft: { darkScheme: false, devFonts: [], designFonts: [], extensions: { categories: [], count: 0 } },
};

const HOME_EVENTS = {
    ipinfo: ['ipinfo:finished', { cards: [{ ip: '203.0.113.10', country_code: 'JP' }] }],
    webrtc: ['webrtc:finished', { servers: [{ ip: '203.0.113.10', natTypeCode: 'srflx', country_code: 'JP' }] }],
    dnsleak: ['dnsleak:finished', { providers: [{ ip: '203.0.113.53', country_code: 'JP' }] }],
};

// A homepage-tests runner that finishes every source but the `failing` ones.
const homeTestsFinishing = (failing = () => []) => {
    const runs = [];
    return {
        runs,
        runMissingHomeTests: async (missing) => {
            runs.push([...missing]);
            for (const source of missing) {
                if (!failing().includes(source)) emitAppEvent(...HOME_EVENTS[source]);
            }
        },
    };
};

const settle = async () => {
    for (let i = 0; i < 5; i += 1) await new Promise((resolve) => setImmediate(resolve));
};

let scope;

const start = ({ homeTests = homeTestsFinishing(), probers = {} } = {}) => {
    const atlas = scope.run(() => useCyberAtlas({
        store: {},
        route: reactive({ name: 'tool', path: '/tools/cyberatlas', params: { slug: 'cyberatlas' }, query: {} }),
        router: { replace: () => assert.fail('the steps never write the route') },
        homeTests,
        probers: {
            observeBrowser: () => ({ timeZone: 'Asia/Tokyo', languages: ['ja-JP'] }),
            probeTrace: async () => ({ available: true, httpProtocol: 'http/2' }),
            runCyberAtlasProbes: async () => LOCAL_PROBES,
            probeCosmeticAdblock: async () => true,
            ...probers,
        },
    }));
    return { atlas, homeTests };
};

const statuses = (atlas) => atlas.stepItems.value.map((item) => item.status);
const runningSteps = (atlas) => atlas.stepItems.value.filter((item) => item.running).map((item) => item.key);

// One click, seen through to the end of its beat.
const click = async (atlas, key) => {
    const done = atlas.checkStep(key);
    mock.timers.tick(1000);
    await done;
    await nextTick();
};

beforeEach(() => {
    mock.timers.enable({ apis: ['setTimeout'] });
    resetPersonaSnapshots();
    scope = effectScope();
    scope.run(() => useAppPersonaCollector());
});

afterEach(() => {
    scope.stop();
    resetPersonaSnapshots();
    mock.timers.reset();
});

describe('useCyberAtlas steps', () => {
    it('unlocks the steps in order only', async () => {
        const { atlas, homeTests } = start();
        assert.deepEqual(statuses(atlas), ['active', 'locked', 'locked', 'locked']);

        for (const key of ['stance', 'rig', 'craft', 'unknown']) await click(atlas, key);
        assert.equal(atlas.unlockedCount.value, 0, 'a later step does nothing before its turn');
        assert.deepEqual(homeTests.runs, []);

        for (const [index, key] of STEPS.entries()) {
            await click(atlas, key);
            assert.deepEqual(statuses(atlas), STEPS.map((_, i) => {
                if (i <= index) return 'unlocked';
                return i === index + 1 ? 'active' : 'locked';
            }));
        }
        await click(atlas, 'route');
        assert.deepEqual(homeTests.runs, [['ipinfo', 'webrtc', 'dnsleak']], 'an unlocked step does not run again');
    });

    it('ignores a click while a step runs', async () => {
        let finishHomeTests;
        const runs = [];
        const { atlas } = start({
            homeTests: {
                runMissingHomeTests: (missing) => {
                    runs.push(missing);
                    return new Promise((resolve) => { finishHomeTests = resolve; });
                },
            },
        });

        const first = atlas.checkStep('route');
        assert.deepEqual(runningSteps(atlas), ['route']);
        await atlas.checkStep('route');
        await atlas.checkStep('stance');
        assert.equal(runs.length, 1);
        assert.deepEqual(runningSteps(atlas), ['route'], 'the first run is still the one in flight');

        for (const event of Object.values(HOME_EVENTS)) emitAppEvent(...event);
        finishHomeTests();
        mock.timers.tick(1000);
        await first;
        assert.deepEqual(runningSteps(atlas), []);
        assert.deepEqual(statuses(atlas), ['unlocked', 'active', 'locked', 'locked']);
    });

    it('keeps Route locked while a homepage source is missing, and retries only that one', async () => {
        let failing = ['dnsleak'];
        const { atlas, homeTests } = start({ homeTests: homeTestsFinishing(() => failing) });

        await click(atlas, 'route');
        assert.deepEqual(statuses(atlas), ['active', 'locked', 'locked', 'locked']);
        assert.deepEqual(runningSteps(atlas), []);
        assert.equal(atlas.stepItems.value[0].needsHomeChecks, true);

        failing = [];
        await click(atlas, 'route');
        assert.equal(atlas.stepItems.value[0].status, 'unlocked');
        assert.equal(atlas.stepItems.value[0].needsHomeChecks, false);
        assert.deepEqual(homeTests.runs, [['ipinfo', 'webrtc', 'dnsleak'], ['dnsleak']]);
    });

    it('keeps Route locked when the homepage tests reject', async () => {
        const { atlas } = start({
            homeTests: { runMissingHomeTests: async () => { throw new Error('trip failed'); } },
        });
        await click(atlas, 'route');
        assert.equal(atlas.unlockedCount.value, 0);
        assert.deepEqual(runningSteps(atlas), []);
    });

    it('keeps Route locked while the local probes fail, and runs them again on a retry', async () => {
        let failing = true;
        let runs = 0;
        const { atlas } = start({
            probers: {
                runCyberAtlasProbes: async () => {
                    runs += 1;
                    if (failing) throw new Error('probe failed');
                    return LOCAL_PROBES;
                },
            },
        });
        await settle(); // the warm-up run fails on its own
        assert.equal(runs, 1);

        await click(atlas, 'route');
        assert.equal(runs, 2);
        assert.equal(atlas.unlockedCount.value, 0);

        failing = false;
        await click(atlas, 'route');
        assert.equal(runs, 3);
        assert.equal(atlas.unlockedCount.value, 1);

        await click(atlas, 'stance');
        assert.equal(runs, 3, 'a result is kept');
    });

    it('unlocks Route without a trace', async () => {
        const { atlas } = start({ probers: { probeTrace: async () => { throw new Error('offline'); } } });
        await click(atlas, 'route');
        assert.equal(atlas.unlockedCount.value, 1);
    });

    it('reveals the archetype after the fourth step only, from every input', async () => {
        const { atlas } = start();
        for (const [index, key] of STEPS.entries()) {
            assert.equal(atlas.revealedEvaluation.value, null, `before ${key}`);
            assert.equal(atlas.collectedLetters.value.filter((entry) => entry.unlocked).length, index);
            await click(atlas, key);
        }

        const revealed = atlas.revealedEvaluation.value;
        assert.equal(revealed.code, 'NSLV');
        assert.equal(atlas.collectedLetters.value.map((entry) => entry.letter).join(''), revealed.code);
        assert.ok(atlas.stepItems.value.every((item) => item.result?.signals.length > 0));
        assert.ok(revealed.axes.stance.signals.includes('adblock_active'), 'the bait verdict counts');
        assert.ok(revealed.axes.route.signals.includes('tz_exit_aligned'), 'browser and IP cards count');
    });
});
