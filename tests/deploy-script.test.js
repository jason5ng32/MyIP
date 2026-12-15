// Specs for scripts/deploy.js: the step order, the optional local scripts,
// the readiness waits, the scheduled run's skip rule, the deployed marker, the
// lock, and that `pnpm build` has no deploy side effects.
// Nothing here spawns a process or touches the network; lock files go to a
// temp directory.
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, beforeEach, describe, it } from 'node:test';

import pkg from '../package.json' with { type: 'json' };
import {
    acquireLock, apiProbe, buildSteps, deploy, frontendProbe, hasPendingDeploy, runLocked, waitUntilReady,
    IF_CHANGED_FLAG, PREBUILD_SCRIPT, PURGE_SCRIPT,
} from '../scripts/deploy.js';

const names = (steps) => steps.map((s) => s.name);
const indexOf = (steps, name) => steps.findIndex((s) => s.name === name);

describe('deploy steps', () => {
    it('run in order: pull, install, pre-build, build, restart, waits, purge', () => {
        const steps = buildSteps({ hasPrebuild: true, hasPurge: true, node: 'node' });
        assert.deepEqual(names(steps), [
            'Pull', 'Install', 'Pre-build', 'Build', 'Restart',
            'Wait for the static server', 'Wait for the API', 'Purge',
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

    it('purges only after the restart and both readiness waits', () => {
        const steps = buildSteps({ hasPrebuild: false, hasPurge: true, node: 'node' });
        const purge = indexOf(steps, 'Purge');
        const waits = [indexOf(steps, 'Wait for the static server'), indexOf(steps, 'Wait for the API')];
        assert.equal(purge, steps.length - 1);
        assert.ok(indexOf(steps, 'Build') < indexOf(steps, 'Restart'));
        for (const wait of waits) {
            assert.ok(steps[wait].wait.url);
            assert.ok(indexOf(steps, 'Restart') < wait);
            assert.ok(wait < purge);
        }
    });

    it('polls the static server on its default port', () => {
        assert.equal(frontendProbe({}).url, 'http://127.0.0.1:18966/');
        assert.equal(frontendProbe({ FRONTEND_PORT: '8080' }).url, 'http://127.0.0.1:8080/');
    });

    it('polls the API on its default port with a localhost Referer', () => {
        assert.equal(apiProbe({}).url, 'http://127.0.0.1:11966/api/configs');
        assert.equal(apiProbe({ BACKEND_PORT: '8081' }).url, 'http://127.0.0.1:8081/api/configs');
        assert.equal(new URL(apiProbe({}).headers.referer).hostname, 'localhost');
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

    it('sends the probe headers', async () => {
        let sent;
        const fetchFn = async (_url, init) => { sent = init.headers; return { status: 200 }; };
        await waitUntilReady({ ...apiProbe({}), fetchFn });
        assert.deepEqual(sent, apiProbe({}).headers);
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

describe('deploy run', () => {
    // Records what a run does; `upstream` lists the successive @{u} readings,
    // `failAt` names the step that throws.
    const harness = ({ upstream, deployed = '', failAt } = {}) => {
        const events = [];
        const readings = [...upstream];
        const attempt = (what) => {
            events.push(what);
            if (what === failAt) throw new Error(`${what} failed`);
        };
        return {
            events,
            deps: {
                steps: buildSteps({ hasPrebuild: false, hasPurge: true, node: 'node', env: {} }),
                run: (step) => attempt(step.name ?? step.args[0]),
                wait: async ({ url }) => attempt(url),
                upstreamCommit: () => readings.shift(),
                deployedCommit: () => deployed,
                markDeployed: (commit) => events.push(`mark ${commit}`),
                log: () => {},
            },
        };
    };
    const API = apiProbe({}).url;

    it('marks the upstream commit as read right after the pull', async () => {
        const { events, deps } = harness({ upstream: ['pulled', 'moved-later'] });
        await deploy(deps);
        assert.deepEqual(events, [
            'Pull', 'Install', 'Build', 'Restart', frontendProbe({}).url, API, 'Purge', 'mark pulled',
        ]);
    });

    it('a scheduled run marks the pulled commit, not the one it compared', async () => {
        const { events, deps } = harness({ upstream: ['fetched', 'pulled'], deployed: 'old' });
        await deploy({ ...deps, ifChanged: true });
        assert.equal(events[0], 'fetch');
        assert.equal(events.at(-1), 'mark pulled');
    });

    it('a scheduled run does nothing when upstream is already deployed', async () => {
        const { events, deps } = harness({ upstream: ['same'], deployed: 'same' });
        await deploy({ ...deps, ifChanged: true });
        assert.deepEqual(events, ['fetch']);
    });

    it('neither purges nor marks when the API never answers', async () => {
        const { events, deps } = harness({ upstream: ['pulled'], failAt: API });
        await assert.rejects(deploy(deps), /failed/);
        assert.equal(events.at(-1), API);
    });

    it('leaves the marker alone when the purge fails', async () => {
        const { events, deps } = harness({ upstream: ['pulled'], failAt: 'Purge' });
        await assert.rejects(deploy(deps), /Purge failed/);
        assert.equal(events.at(-1), 'Purge');
    });
});

describe('deploy lock', () => {
    const root = mkdtempSync(join(tmpdir(), 'myip-deploy-lock-'));
    after(() => rmSync(root, { recursive: true }));

    let dir;
    let path;
    beforeEach(() => {
        dir = mkdtempSync(join(root, 'case-'));
        path = join(dir, 'deploy.lock');
    });

    const owner = () => readFileSync(path, 'utf8').trim();
    const alive = (...pids) => (pid) => pids.includes(pid);

    it('records the pid and leaves no file behind once released', () => {
        const lock = acquireLock({ path, pid: 11, isAlive: alive(11) });
        assert.equal(owner(), '11');
        assert.deepEqual(readdirSync(dir), ['deploy.lock']);
        lock.release();
        assert.deepEqual(readdirSync(dir), []);
    });

    it('names the live holder and leaves its lock in place', () => {
        acquireLock({ path, pid: 11, isAlive: alive(11) });
        assert.deepEqual(acquireLock({ path, pid: 22, isAlive: alive(11, 22) }), { heldBy: 11 });
        assert.equal(owner(), '11');
        assert.deepEqual(readdirSync(dir), ['deploy.lock']);
    });

    it('sees a real running process as the holder', () => {
        acquireLock({ path });
        assert.deepEqual(acquireLock({ path, pid: 22 }), { heldBy: process.pid });
    });

    it('takes over a lock whose process is gone, or that names none', () => {
        for (const content of ['11\n', '', 'garbage', '0']) {
            writeFileSync(path, content);
            const lock = acquireLock({ path, pid: 22, isAlive: (pid) => pid === 22 });
            assert.equal(owner(), '22');
            assert.deepEqual(readdirSync(dir), ['deploy.lock']);
            lock.release();
        }
    });

    it('keeps the lock of a run that took the stale one over first', () => {
        writeFileSync(path, '11\n');
        // Run 33 replaces the stale lock between this run's look and its takeover.
        const isAlive = (pid) => {
            if (pid === 11) writeFileSync(path, '33\n');
            return pid !== 11;
        };
        assert.deepEqual(acquireLock({ path, pid: 22, isAlive }), { heldBy: 33 });
        assert.equal(owner(), '33');
        assert.deepEqual(readdirSync(dir), ['deploy.lock']);
    });

    it('yields to a live takeover and recovers from an interrupted one', () => {
        writeFileSync(path, '11\n');
        writeFileSync(`${path}.takeover`, '33\n');
        assert.deepEqual(acquireLock({ path, pid: 22, isAlive: alive(22, 33) }), { heldBy: 33 });
        assert.equal(owner(), '11');
        acquireLock({ path, pid: 22, isAlive: alive(22) });
        assert.equal(owner(), '22');
        assert.deepEqual(readdirSync(dir), ['deploy.lock']);
    });

    it("never releases someone else's lock", () => {
        const lock = acquireLock({ path, pid: 11, isAlive: alive(11) });
        writeFileSync(path, '22\n');
        lock.release();
        assert.equal(owner(), '22');
    });

    it('is held for the whole task and released on success and failure', async () => {
        const lock = { path, pid: 11, isAlive: alive(11) };
        await runLocked({ lock }, async () => assert.equal(owner(), '11'));
        assert.deepEqual(readdirSync(dir), []);
        await assert.rejects(runLocked({ lock }, async () => { throw new Error('build broke'); }), /build broke/);
        assert.deepEqual(readdirSync(dir), []);
    });

    it('on contention a scheduled run logs one line and a manual run fails', async () => {
        acquireLock({ path, pid: 11, isAlive: alive(11) });
        const lock = { path, pid: 22, isAlive: alive(11, 22) };
        const task = async () => assert.fail('must not run');
        const lines = [];
        await runLocked({ lock, ifChanged: true, log: (line) => lines.push(line) }, task);
        assert.equal(lines.length, 1);
        assert.match(lines[0], /pid 11/);
        await assert.rejects(runLocked({ lock, ifChanged: false }, task), /another deploy is running \(pid 11/);
        assert.equal(owner(), '11');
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
