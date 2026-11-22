// Tests for runMissingHomeTests (frontend/utils/home-tests.js): source ids →
// commands over the real app command bus, the trip home when an owner is not
// registered, and the optional trip back.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { registerAppCommand } from '../frontend/utils/app-commands.js';
import {
    HOME_TEST_COMMANDS,
    HOME_TEST_TIMEOUT_MS,
    runMissingHomeTests,
} from '../frontend/utils/home-tests.js';

// Fake router: records pushes; `onPush` runs after each (e.g. Home mounting).
const fakeRouter = (path = '/tools/x', onPush = () => {}) => {
    const pushes = [];
    const router = {
        pushes,
        currentRoute: { value: { path } },
        push: async (to) => {
            pushes.push(to);
            router.currentRoute.value = { path: to };
            onPush(to);
        },
    };
    return router;
};

describe('runMissingHomeTests', () => {
    it('maps the three homepage sources with a 60 s timeout', () => {
        assert.deepEqual({ ...HOME_TEST_COMMANDS }, {
            ipinfo: 'ipinfo:refresh',
            webrtc: 'webrtc:run',
            dnsleak: 'dnsleak:run',
        });
        assert.equal(HOME_TEST_TIMEOUT_MS, 60000);
    });

    it('does nothing for an empty or unknown list', async () => {
        const router = fakeRouter();
        assert.deepEqual(await runMissingHomeTests(router, []), { viaHome: false });
        assert.deepEqual(await runMissingHomeTests(router, ['nope']), { viaHome: false });
        assert.deepEqual(router.pushes, []);
    });

    it('dispatches in place when every owner is registered', async () => {
        const ran = [];
        const offs = ['ipinfo:refresh', 'dnsleak:run']
            .map((name) => registerAppCommand(name, () => { ran.push(name); }));
        try {
            const router = fakeRouter();
            const result = await runMissingHomeTests(router, ['ipinfo', 'dnsleak'], { returnTo: '/tools/x' });
            assert.deepEqual(result, { viaHome: false });
            assert.deepEqual(router.pushes, []);
            assert.deepEqual(ran.sort(), ['dnsleak:run', 'ipinfo:refresh']);
        } finally {
            offs.forEach((off) => off());
        }
    });

    it('goes home when an owner is missing, then back to returnTo', async () => {
        const ran = [];
        let offs = [];
        // Home mounting registers the owner after the push.
        const router = fakeRouter('/tools/x', (to) => {
            if (to === '/') offs = [registerAppCommand('webrtc:run', () => { ran.push('webrtc'); })];
        });
        try {
            const result = await runMissingHomeTests(router, ['webrtc'], { returnTo: '/tools/x' });
            assert.deepEqual(result, { viaHome: true });
            assert.deepEqual(router.pushes, ['/', '/tools/x']);
            assert.deepEqual(ran, ['webrtc']);
        } finally {
            offs.forEach((off) => off());
        }
    });

    it('stays put without returnTo, or when the visitor left Home meanwhile', async () => {
        const offs = [];
        try {
            const stay = fakeRouter('/tools/x', (to) => {
                if (to === '/') offs.push(registerAppCommand('ipinfo:refresh', () => {}));
            });
            await runMissingHomeTests(stay, ['ipinfo']);
            assert.deepEqual(stay.pushes, ['/']);
            offs.splice(0).forEach((off) => off());

            const left = fakeRouter('/tools/x', (to) => {
                if (to === '/') {
                    offs.push(registerAppCommand('ipinfo:refresh', () => {
                        left.currentRoute.value = { path: '/tools/other' };
                    }));
                }
            });
            await runMissingHomeTests(left, ['ipinfo'], { returnTo: '/tools/x' });
            assert.deepEqual(left.pushes, ['/']);
        } finally {
            offs.forEach((off) => off());
        }
    });

    it('settles quietly when a command rejects', async () => {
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
});
