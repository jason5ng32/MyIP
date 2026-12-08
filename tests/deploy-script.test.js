// Specs for scripts/deploy.js: the step order, the optional local scripts,
// the readiness wait, the scheduled run's skip rule, and that `pnpm build`
// has no deploy side effects.
// Nothing here spawns a process or touches the network.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import pkg from '../package.json' with { type: 'json' };
import {
    buildSteps, frontendUrl, hasPendingDeploy, waitUntilReady,
    IF_CHANGED_FLAG, PREBUILD_SCRIPT, PURGE_SCRIPT,
} from '../scripts/deploy.js';

const names = (steps) => steps.map((s) => s.name);
const indexOf = (steps, name) => steps.findIndex((s) => s.name === name);

describe('deploy steps', () => {
    it('run in order: pull, install, pre-build, build, restart, wait, purge', () => {
        const steps = buildSteps({ hasPrebuild: true, hasPurge: true, node: 'node' });
        assert.deepEqual(names(steps), [
            'Pull', 'Install', 'Pre-build', 'Build', 'Restart', 'Wait for the static server', 'Purge',
        ]);
        assert.deepEqual(steps[0], { name: 'Pull', cmd: 'git', args: ['pull', '--ff-only'] });
        assert.deepEqual(steps[1].args, ['install', '--frozen-lockfile']);
        assert.deepEqual(steps[3], { name: 'Build', cmd: 'pnpm', args: ['build'] });
        assert.deepEqual(steps[4].args, ['startOrRestart', 'ecosystem.config.cjs', '--update-env']);
        assert.equal(steps[4].cmd, 'pm2');
    });

    it('runs the optional local scripts when present', () => {
        const steps = buildSteps({ hasPrebuild: true, hasPurge: true, node: 'node' });
        const pre = steps[indexOf(steps, 'Pre-build')];
        const purge = steps[indexOf(steps, 'Purge')];
        assert.deepEqual(pre, { name: 'Pre-build', cmd: 'node', args: ['--env-file-if-exists=.env', PREBUILD_SCRIPT] });
        assert.deepEqual(purge, { name: 'Purge', cmd: 'node', args: ['--env-file-if-exists=.env', PURGE_SCRIPT] });
    });

    it('skips the optional local scripts when absent', () => {
        const steps = buildSteps({ hasPrebuild: false, hasPurge: false, node: 'node' });
        for (const name of ['Pre-build', 'Purge']) {
            const step = steps[indexOf(steps, name)];
            assert.ok(step.skip, `${name} should be skipped`);
            assert.equal(step.cmd, undefined);
        }
    });

    it('purges only after the restart and the readiness wait', () => {
        const steps = buildSteps({ hasPrebuild: false, hasPurge: true, node: 'node' });
        const purge = indexOf(steps, 'Purge');
        const wait = steps.findIndex((s) => s.wait);
        assert.equal(purge, steps.length - 1);
        assert.ok(indexOf(steps, 'Build') < indexOf(steps, 'Restart'));
        assert.ok(indexOf(steps, 'Restart') < wait);
        assert.ok(wait < purge);
    });

    it('polls the static server on its default port', () => {
        assert.equal(frontendUrl({}), 'http://127.0.0.1:18966/');
        assert.equal(frontendUrl({ FRONTEND_PORT: '8080' }), 'http://127.0.0.1:8080/');
    });
});

describe('waitUntilReady', () => {
    // A fake clock the injected sleep advances.
    const clock = () => {
        let t = 0;
        return { now: () => t, sleep: async (ms) => { t += ms; } };
    };

    it('resolves on a 200 after failures', async () => {
        const { now, sleep } = clock();
        const answers = [() => { throw new Error('ECONNREFUSED'); }, () => ({ status: 502 }), () => ({ status: 200 })];
        let calls = 0;
        const fetchFn = async () => answers[calls++]();
        await waitUntilReady({ url: 'http://127.0.0.1:1/', fetchFn, sleep, now, timeoutMs: 10_000, intervalMs: 500 });
        assert.equal(calls, 3);
    });

    it('rejects on timeout', async () => {
        const { now, sleep } = clock();
        let calls = 0;
        const fetchFn = async () => { calls++; return { status: 503 }; };
        await assert.rejects(
            waitUntilReady({ url: 'http://127.0.0.1:1/', fetchFn, sleep, now, timeoutMs: 3_000, intervalMs: 1_000 }),
            /did not answer 200/,
        );
        assert.equal(calls, 4);
    });
});

describe('scheduled run (--if-changed)', () => {
    it('skips only when the upstream commit is the one last deployed', () => {
        assert.equal(hasPendingDeploy({ upstream: 'abc', deployed: 'abc' }), false);
        assert.equal(hasPendingDeploy({ upstream: 'def', deployed: 'abc' }), true);
    });

    it('deploys when nothing was deployed here yet', () => {
        assert.equal(hasPendingDeploy({ upstream: 'abc', deployed: '' }), true);
        assert.equal(hasPendingDeploy({ upstream: '', deployed: '' }), true);
    });

    it('is spelled --if-changed', () => {
        assert.equal(IF_CHANGED_FLAG, '--if-changed');
    });
});

describe('package.json', () => {
    it('has no postbuild hook: `pnpm build` deploys nothing', () => {
        assert.equal(pkg.scripts.postbuild, undefined);
    });

    it('runs the deploy script as `pnpm run deploy`', () => {
        assert.equal(pkg.scripts.deploy, 'node --env-file-if-exists=.env scripts/deploy.js');
    });
});
