// Runs the homepage tests a tool depends on that have not run yet (IP cards,
// WebRTC, DNS leak) through the app command bus. The owners are homepage
// sections: a cached Home runs them in place; one that never mounted needs a
// trip home first, optionally followed by a trip back to the caller's page.

import { dispatchAppCommand, hasAppCommand, waitForAppCommand } from './app-commands.js';

// Per-command wait for registration, then for the run itself.
export const HOME_TEST_TIMEOUT_MS = 60 * 1000;

// Homepage source id → its owner's command (payload-free: these tests never
// ran, so nothing needs the refresh / reset variants).
export const HOME_TEST_COMMANDS = Object.freeze({
    ipinfo: 'ipinfo:refresh',
    webrtc: 'webrtc:run',
    dnsleak: 'dnsleak:run',
});

/**
 * Dispatch the command of every source id in `missing`, each under
 * HOME_TEST_TIMEOUT_MS; failures settle quietly. Goes to `/` first when an
 * owner is not registered, then to `returnTo` if given and still on `/`.
 * Resolves `{ viaHome }` once every dispatch settles.
 */
export const runMissingHomeTests = async (router, missing = [], { returnTo = '' } = {}) => {
    const commands = missing.map((source) => HOME_TEST_COMMANDS[source]).filter(Boolean);
    if (!commands.length) return { viaHome: false };
    const viaHome = !commands.every(hasAppCommand);
    if (viaHome) await router.push('/');
    await Promise.allSettled(commands.map(async (command) => {
        await waitForAppCommand(command, { timeoutMs: HOME_TEST_TIMEOUT_MS });
        await dispatchAppCommand(command, {}, { timeoutMs: HOME_TEST_TIMEOUT_MS });
    }));
    if (viaHome && returnTo && router.currentRoute.value.path === '/') {
        await router.push(returnTo);
    }
    return { viaHome };
};
