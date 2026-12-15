// Runs the homepage tests a tool depends on that have not run yet (IP cards,
// WebRTC, DNS leak). The owners are homepage sections: a cached Home runs them
// in place through the app command bus. One that never mounted needs a trip
// home: its own initial load runs ipinfo and the `autoRun*` sections, so
// those are awaited by their `*:finished` events (listening before the push);
// the rest are dispatched once registered. Then, still on Home, the trip
// returns to the page it started from — a history step when that is the
// previous entry. `onTripStart` / `onTripEnd` bracket the trip.

import { dispatchAppCommand, hasAppCommand, waitForAppCommand } from './app-commands.js';
import { waitForAppEvent } from './app-events.js';
import { resolveReturnTarget } from './back-target.js';

// Per-source wait for registration, then for the run itself.
export const HOME_TEST_TIMEOUT_MS = 60 * 1000;

// Homepage source id → its owner's command (payload-free: these tests never
// ran, so nothing needs the refresh / reset variants).
export const HOME_TEST_COMMANDS = Object.freeze({
    ipinfo: 'ipinfo:refresh',
    webrtc: 'webrtc:run',
    dnsleak: 'dnsleak:run',
});

// Source id → the event its owner emits on finishing.
export const HOME_TEST_EVENTS = Object.freeze({
    ipinfo: 'ipinfo:finished',
    webrtc: 'webrtc:finished',
    dnsleak: 'dnsleak:finished',
});

// Source id → the preference that has Home's initial load run it
// (use-refresh-orchestrator.js); null = always runs.
export const HOME_TEST_AUTORUN = Object.freeze({
    ipinfo: null,
    webrtc: 'autoRunWebRTC',
    dnsleak: 'autoRunDnsLeak',
});

export const homeLoadRuns = (source, prefs) => {
    const pref = HOME_TEST_AUTORUN[source];
    return pref === null || Boolean(pref && prefs?.[pref]);
};

const DEFAULT_BUS = { hasAppCommand, dispatchAppCommand, waitForAppCommand, waitForAppEvent };

const readHistoryState = () => globalThis.history?.state;

/**
 * Run every source id in `missing`, each under `timeoutMs`; failures settle
 * quietly. `prefs`: the stored preferences Home's initial load reads.
 * Resolves `{ viaHome }` once every run settles (and the trip has returned).
 */
export const runMissingHomeTests = async (router, missing = [], {
    prefs = {},
    bus = DEFAULT_BUS,
    historyState = readHistoryState,
    timeoutMs = HOME_TEST_TIMEOUT_MS,
    onTripStart = () => {},
    onTripEnd = () => {},
} = {}) => {
    const sources = missing.filter((source) => HOME_TEST_COMMANDS[source]);
    if (!sources.length) return { viaHome: false };
    const options = { timeoutMs };
    const dispatch = async (source) => {
        await bus.waitForAppCommand(HOME_TEST_COMMANDS[source], options);
        await bus.dispatchAppCommand(HOME_TEST_COMMANDS[source], {}, options);
    };

    // Home cached: run in place.
    if (sources.every((source) => bus.hasAppCommand(HOME_TEST_COMMANDS[source]))) {
        await Promise.allSettled(sources.map(dispatch));
        return { viaHome: false };
    }

    // Home never mounted: listen for what its initial load runs, then go.
    const origin = router.currentRoute.value.fullPath;
    const heard = sources
        .filter((source) => homeLoadRuns(source, prefs))
        .map((source) => bus.waitForAppEvent(HOME_TEST_EVENTS[source], options));
    heard.forEach((promise) => promise.catch(() => {})); // settled below
    try {
        onTripStart({ origin });
        await router.push('/');
        const sent = sources.filter((source) => !homeLoadRuns(source, prefs)).map(dispatch);
        await Promise.allSettled([...heard, ...sent]);
        if (router.currentRoute.value.path === '/') {
            if (resolveReturnTarget(historyState(), origin) === 'back') router.back();
            else await router.push(origin);
        }
    } finally {
        onTripEnd();
    }
    return { viaHome: true };
};
