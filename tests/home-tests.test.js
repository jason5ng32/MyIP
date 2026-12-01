// Tests for runMissingHomeTests (frontend/utils/home-tests.js): in place over
// the real app command bus when Home is cached; otherwise a trip home that
// listens for what Home's initial load runs and dispatches the rest, then
// returns (history step or push) while still on Home, bracketed by the hooks.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { registerAppCommand } from '../frontend/utils/app-commands.js';
import {
    HOME_TEST_AUTORUN,
    HOME_TEST_COMMANDS,
    HOME_TEST_EVENTS,
    HOME_TEST_TIMEOUT_MS,
    homeLoadRuns,
    runMissingHomeTests,
} from '../frontend/utils/home-tests.js';

// Fake router: records pushes and back steps; `onPush` runs after each.
const fakeRouter = (fullPath = '/tools/x?q=A', onPush = () => {}) => {
    const pushes = [];
    const router = {
        pushes,
        backs: 0,
        currentRoute: { value: { path: fullPath.split('?')[0], fullPath } },
        push: async (to) => {
            pushes.push(to);
            router.currentRoute.value = { path: to.split('?')[0], fullPath: to };
            onPush(to);
        },
        back: () => { router.backs += 1; },
    };
    return router;
};

// Fake bus for the trip: commands register when Home mounts (the push);
// events fire when the test calls `emit`.
const fakeBus = () => {
    const registered = new Set();
    const dispatched = [];
    const listening = [];
    const waiters = new Map();
    const bus = {
        registered,
        dispatched,
        listening,
        hasAppCommand: (name) => registered.has(name),
        waitForAppCommand: async () => {},
        dispatchAppCommand: async (name) => { dispatched.push(name); },
        waitForAppEvent: (event) => new Promise((resolve, reject) => {
            listening.push(event);
            waiters.set(event, { resolve, reject });
        }),
        emit: (event) => waiters.get(event)?.resolve({}),
        fail: (event) => waiters.get(event)?.reject(new Error('timeout')),
    };
    return bus;
};

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

const hooks = () => {
    const calls = [];
    return {
        calls,
        onTripStart: (info) => calls.push(['start', info]),
        onTripEnd: () => calls.push(['end']),
    };
};

describe('runMissingHomeTests', () => {
    it('maps the three homepage sources with a 60 s timeout', () => {
        assert.deepEqual({ ...HOME_TEST_COMMANDS }, {
            ipinfo: 'ipinfo:refresh',
            webrtc: 'webrtc:run',
            dnsleak: 'dnsleak:run',
        });
        assert.deepEqual({ ...HOME_TEST_EVENTS }, {
            ipinfo: 'ipinfo:finished',
            webrtc: 'webrtc:finished',
            dnsleak: 'dnsleak:finished',
        });
        assert.deepEqual({ ...HOME_TEST_AUTORUN }, {
            ipinfo: null,
            webrtc: 'autoRunWebRTC',
            dnsleak: 'autoRunDnsLeak',
        });
        assert.equal(HOME_TEST_TIMEOUT_MS, 60000);
    });

    it('knows what Home\'s initial load runs', () => {
        assert.equal(homeLoadRuns('ipinfo', {}), true);
        assert.equal(homeLoadRuns('ipinfo', undefined), true);
        assert.equal(homeLoadRuns('webrtc', { autoRunWebRTC: true }), true);
        assert.equal(homeLoadRuns('webrtc', { autoRunWebRTC: false }), false);
        assert.equal(homeLoadRuns('dnsleak', { autoRunDnsLeak: true }), true);
        assert.equal(homeLoadRuns('dnsleak', {}), false);
        assert.equal(homeLoadRuns('nope', { nope: true }), false);
    });

    it('does nothing for an empty or unknown list', async () => {
        const router = fakeRouter();
        const h = hooks();
        assert.deepEqual(await runMissingHomeTests(router, [], h), { viaHome: false });
        assert.deepEqual(await runMissingHomeTests(router, ['nope'], h), { viaHome: false });
        assert.deepEqual(router.pushes, []);
        assert.deepEqual(h.calls, []);
    });

    it('dispatches in place when every owner is registered, without hooks', async () => {
        const ran = [];
        const offs = ['ipinfo:refresh', 'dnsleak:run']
            .map((name) => registerAppCommand(name, () => { ran.push(name); }));
        try {
            const router = fakeRouter();
            const h = hooks();
            const result = await runMissingHomeTests(router, ['ipinfo', 'dnsleak'], { prefs: { autoRunDnsLeak: true }, ...h });
            assert.deepEqual(result, { viaHome: false });
            assert.deepEqual(router.pushes, []);
            assert.equal(router.backs, 0);
            assert.deepEqual(ran.sort(), ['dnsleak:run', 'ipinfo:refresh']);
            assert.deepEqual(h.calls, []);
        } finally {
            offs.forEach((off) => off());
        }
    });

    it('settles quietly in place when a command rejects', async () => {
        const offs = [
            registerAppCommand('ipinfo:refresh', () => { throw new Error('boom'); }),
            registerAppCommand('webrtc:run', () => 'ok'),
        ];
        try {
            const result = await runMissingHomeTests(fakeRouter(), ['ipinfo', 'webrtc']);
            assert.deepEqual(result, { viaHome: false });
        } finally {
            offs.forEach((off) => off());
        }
    });

    it('listens for what the initial load runs, dispatches the rest, then steps back', async () => {
        const bus = fakeBus();
        const order = [];
        const router = fakeRouter('/tools/x?q=A', (to) => {
            if (to === '/') {
                order.push(`push / after listening to ${bus.listening.join(',')}`);
                Object.values(HOME_TEST_COMMANDS).forEach((name) => bus.registered.add(name));
            }
        });
        const h = hooks();
        const done = runMissingHomeTests(router, ['ipinfo', 'webrtc', 'dnsleak'], {
            prefs: { autoRunWebRTC: true, autoRunDnsLeak: false },
            bus,
            historyState: () => ({ back: '/tools/x?q=A', current: '/' }),
            ...h,
        });
        await tick();
        assert.deepEqual(order, ['push / after listening to ipinfo:finished,webrtc:finished']);
        assert.deepEqual(bus.dispatched, ['dnsleak:run']);
        assert.deepEqual(h.calls, [['start', { origin: '/tools/x?q=A' }]]);
        bus.emit('ipinfo:finished');
        bus.emit('webrtc:finished');
        assert.deepEqual(await done, { viaHome: true });
        assert.deepEqual(router.pushes, ['/']);
        assert.equal(router.backs, 1);
        assert.deepEqual(h.calls.at(-1), ['end']);
    });

    it('pushes the origin back when it is not the previous entry', async () => {
        const bus = fakeBus();
        const router = fakeRouter('/tools/x?q=A', (to) => {
            if (to === '/') bus.registered.add('ipinfo:refresh');
        });
        const done = runMissingHomeTests(router, ['ipinfo'], {
            bus, historyState: () => ({ back: '/tools/other', current: '/' }),
        });
        await tick();
        bus.emit('ipinfo:finished');
        await done;
        assert.deepEqual(router.pushes, ['/', '/tools/x?q=A']);
        assert.equal(router.backs, 0);
    });

    it('settles a timed-out section and still returns, ending the trip', async () => {
        const bus = fakeBus();
        const router = fakeRouter('/tools/x', (to) => {
            if (to === '/') bus.registered.add('ipinfo:refresh');
        });
        const h = hooks();
        const done = runMissingHomeTests(router, ['ipinfo'], { bus, historyState: () => null, ...h });
        await tick();
        bus.fail('ipinfo:finished');
        assert.deepEqual(await done, { viaHome: true });
        assert.deepEqual(router.pushes, ['/', '/tools/x']);
        assert.deepEqual(h.calls.map(([name]) => name), ['start', 'end']);
    });

    it('stays put when the visitor left Home meanwhile, still ending the trip', async () => {
        const bus = fakeBus();
        const router = fakeRouter('/tools/x', (to) => {
            if (to === '/') bus.registered.add('ipinfo:refresh');
        });
        const h = hooks();
        const done = runMissingHomeTests(router, ['ipinfo'], {
            bus, historyState: () => ({ back: '/tools/x' }), ...h,
        });
        await tick();
        router.currentRoute.value = { path: '/tools/x', fullPath: '/tools/x' };
        bus.emit('ipinfo:finished');
        await done;
        assert.deepEqual(router.pushes, ['/']);
        assert.equal(router.backs, 0);
        assert.deepEqual(h.calls.map(([name]) => name), ['start', 'end']);
    });

    it('ends the trip when going home throws', async () => {
        const bus = fakeBus();
        const router = fakeRouter();
        router.push = async () => { throw new Error('blocked'); };
        const h = hooks();
        await assert.rejects(runMissingHomeTests(router, ['ipinfo'], { bus, ...h }), /blocked/);
        assert.deepEqual(h.calls.map(([name]) => name), ['start', 'end']);
    });
});
