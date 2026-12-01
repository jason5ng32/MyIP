// Tests for frontend/composables/use-home-tests.js — the runner gets the
// router, the stored preferences and two hooks: the trip's start queues a
// persistent toast naming the tool with a "Back now" action to the origin,
// its end cancels that toast.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { HOME_TESTS_TRIP_TOAST_ID, useHomeTests } from '../frontend/composables/use-home-tests.js';

const setup = (slug = 'cyberatlas') => {
    const toasts = [];
    const runs = [];
    const store = {
        userPreferences: { autoRunWebRTC: true },
        queueToast: (request) => toasts.push(request),
        cancelToast: (id) => toasts.push({ id, cancel: true }),
    };
    const router = { name: 'router' };
    const t = (key, params) => (params ? `${key}:${JSON.stringify(params)}` : key);
    const run = async (...args) => {
        runs.push(args);
        return { viaHome: true };
    };
    const { runMissingHomeTests } = useHomeTests({ slug, store, router, t, run });
    return { toasts, runs, store, router, runMissingHomeTests };
};

describe('useHomeTests', () => {
    it('passes the router, the missing list and the stored preferences', async () => {
        const { runs, store, router, runMissingHomeTests } = setup();
        assert.deepEqual(await runMissingHomeTests(['ipinfo']), { viaHome: true });
        const [[gotRouter, missing, options]] = runs;
        assert.equal(gotRouter, router);
        assert.deepEqual(missing, ['ipinfo']);
        assert.equal(options.prefs, store.userPreferences);
    });

    it('shows a persistent toast naming the tool for the trip, then cancels it', async () => {
        const { toasts, runs, runMissingHomeTests } = setup('personacheck');
        await runMissingHomeTests(['webrtc']);
        const [[, , { onTripStart, onTripEnd }]] = runs;
        onTripStart({ origin: '/tools/personacheck' });
        assert.deepEqual(toasts[0], {
            id: HOME_TESTS_TRIP_TOAST_ID,
            style: 'text-info',
            title: 'alert.HomeTestsTripTitle:{"tool":"personacheck.Title"}',
            message: 'alert.HomeTestsTripMessage',
            duration: Infinity,
            action: { label: 'alert.HomeTestsTripBack', to: '/tools/personacheck' },
        });
        onTripEnd();
        assert.deepEqual(toasts[1], { id: HOME_TESTS_TRIP_TOAST_ID, cancel: true });
    });

    it('keeps the origin query in the action', async () => {
        const { toasts, runs, runMissingHomeTests } = setup('cyberatlas');
        await runMissingHomeTests(['ipinfo']);
        runs[0][2].onTripStart({ origin: '/tools/cyberatlas?q=ABCD' });
        assert.equal(toasts[0].action.to, '/tools/cyberatlas?q=ABCD');
        assert.match(toasts[0].title, /cyberatlas\.Title/);
    });
});
