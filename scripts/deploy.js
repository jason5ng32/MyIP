// scripts/deploy.js — one ordered production deploy (`pnpm run deploy`):
// pull, install, the optional local pre-build script, build, restart both
// apps through pm2, wait for the static server and the API to answer, then
// the optional local edge-cache purge script. Stops at the first failure, so
// a failed build never restarts, and nothing is purged before both new
// processes serve. `pnpm run deploy --if-changed` (for a scheduler) fetches
// first and deploys only when the upstream commit is not the one last
// deployed here. One run at a time per checkout: a lock covers the whole run.
// Node built-ins only, as it runs before the install.
import { spawnSync } from 'node:child_process';
import { existsSync, linkSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';

export const PREBUILD_SCRIPT = 'scripts/seo-content/build.js';
export const PURGE_SCRIPT = 'scripts/purge-index-cache.js';
export const IF_CHANGED_FLAG = '--if-changed';
// Both live inside the git directory: the last upstream commit deployed here,
// and the pid of the run in progress.
const DEPLOYED_MARKER = 'myip-deployed';
const DEPLOY_LOCK = 'myip-deploy.lock';
const ENV_FLAG = '--env-file-if-exists=.env';

// What the wait steps poll. Ports default as in frontend-server.js and
// backend-server.js.
export const frontendProbe = (env = process.env) => ({
    url: `http://127.0.0.1:${parseInt(env.FRONTEND_PORT || 18966, 10)}/`,
});

// /api/configs needs no dataset, storage or key; the API's referer guard
// always lets localhost through.
export const apiProbe = (env = process.env) => ({
    url: `http://127.0.0.1:${parseInt(env.BACKEND_PORT || 11966, 10)}/api/configs`,
    headers: { referer: 'http://localhost/' },
});

// The ordered step list; optional scripts appear only when present.
// A `wait` step polls its probe instead of spawning a command.
export const buildSteps = ({ hasPrebuild, hasPurge, node = process.execPath, env = process.env }) => {
    const steps = [
        { name: 'Pull', cmd: 'git', args: ['pull', '--ff-only'] },
        { name: 'Install', cmd: 'pnpm', args: ['install', '--frozen-lockfile'] },
    ];
    if (hasPrebuild) steps.push({ name: 'Pre-build', cmd: node, args: [ENV_FLAG, PREBUILD_SCRIPT] });
    else steps.push({ name: 'Pre-build', skip: `${PREBUILD_SCRIPT} not found` });
    steps.push(
        { name: 'Build', cmd: 'pnpm', args: ['build'] },
        { name: 'Restart', cmd: 'pm2', args: ['startOrRestart', 'ecosystem.config.cjs', '--update-env'] },
        { name: 'Wait for the static server', wait: frontendProbe(env) },
        { name: 'Wait for the API', wait: apiProbe(env) },
    );
    if (hasPurge) steps.push({ name: 'Purge', cmd: node, args: [ENV_FLAG, PURGE_SCRIPT] });
    else steps.push({ name: 'Purge', skip: `${PURGE_SCRIPT} not found` });
    return steps;
};

// Resolves once `url` answers 200; rejects when `timeoutMs` runs out.
export const waitUntilReady = async ({
    url,
    headers = {},
    fetchFn = fetch,
    sleep = delay,
    now = Date.now,
    timeoutMs = 60_000,
    intervalMs = 1_000,
}) => {
    const deadline = now() + timeoutMs;
    for (;;) {
        try {
            const res = await fetchFn(url, { headers, signal: AbortSignal.timeout(intervalMs * 5) });
            if (res.status === 200) return;
        } catch {
            // not listening yet
        }
        if (now() >= deadline) throw new Error(`${url} did not answer 200 within ${timeoutMs / 1000}s`);
        await sleep(intervalMs);
    }
};

// The pid in a lock file: null without a file, NaN when it holds no number.
const lockOwner = (path) => {
    try {
        return parseInt(readFileSync(path, 'utf8'), 10);
    } catch (err) {
        if (err.code === 'ENOENT') return null;
        throw err;
    }
};

const isProcessAlive = (pid) => {
    if (!(pid > 0)) return false;
    try {
        process.kill(pid, 0);
        return true;
    } catch (err) {
        return err.code === 'EPERM'; // another user's process
    }
};

// Takes the lock file → `{ release }`, or `{ heldBy }` with the pid of the
// live run that has it. A lock whose process is gone is taken over.
export const acquireLock = ({ path, pid = process.pid, isAlive = isProcessAlive }) => {
    const draft = `${path}.${pid}`;
    for (;;) {
        // Linking a finished file: the lock never exists without its pid.
        writeFileSync(draft, `${pid}\n`);
        try {
            linkSync(draft, path);
            return { release: () => { if (lockOwner(path) === pid) unlinkSync(path); } };
        } catch (err) {
            if (err.code !== 'EEXIST') throw err;
        } finally {
            unlinkSync(draft);
        }

        const owner = lockOwner(path);
        if (owner === null) continue;
        if (isAlive(owner)) return { heldBy: owner };

        // A stale lock is removed only under a second lock and after a fresh
        // look, so a run that took it over meanwhile keeps its own.
        const takeover = acquireLock({ path: `${path}.takeover`, pid, isAlive });
        if (takeover.heldBy) return takeover;
        try {
            const current = lockOwner(path);
            if (current !== null && !isAlive(current)) unlinkSync(path);
        } finally {
            takeover.release();
        }
    }
};

// Runs `task` under the lock. While another run has it, a scheduled run
// skips and a manual one fails.
export const runLocked = async ({ lock, ifChanged, log = console.log }, task) => {
    const { heldBy, release } = acquireLock(lock);
    if (heldBy) {
        if (!ifChanged) throw new Error(`another deploy is running (pid ${heldBy}, lock ${lock.path})`);
        log(`Another deploy is running (pid ${heldBy}); skipping this run.`);
        return;
    }
    try {
        await task();
    } finally {
        release();
    }
};

const runCommand = ({ cmd, args }) => {
    const result = spawnSync(cmd, args, { stdio: 'inherit' });
    if (result.error?.code === 'ENOENT') {
        throw new Error(cmd === 'pm2'
            ? 'pm2 is not installed or not on PATH'
            : `${cmd} not found on PATH`);
    }
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error(`${cmd} ${args.join(' ')} exited with ${result.status ?? result.signal}`);
};

// A command's trimmed stdout.
const capture = (cmd, args) => {
    const result = spawnSync(cmd, args, { encoding: 'utf8' });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error(`${cmd} ${args.join(' ')} exited with ${result.status ?? result.signal}`);
    return result.stdout.trim();
};

const gitPath = (name) => capture('git', ['rev-parse', '--git-path', name]);

const readUpstream = () => capture('git', ['rev-parse', '@{u}']);

const readDeployed = () => {
    const path = gitPath(DEPLOYED_MARKER);
    return existsSync(path) ? readFileSync(path, 'utf8').trim() : '';
};

// Whether a scheduled run has work: a failed deploy leaves the marker
// behind, so the next run tries again.
export const hasPendingDeploy = ({ upstream, deployed }) => !upstream || upstream !== deployed;

const writeDeployed = (commit) => writeFileSync(gitPath(DEPLOYED_MARKER), `${commit}\n`);

// The run itself. The marker gets the upstream commit as of the pull: HEAD
// may carry local commits, and either may move during the build.
export const deploy = async ({
    ifChanged,
    steps,
    run = runCommand,
    wait = waitUntilReady,
    upstreamCommit = readUpstream,
    deployedCommit = readDeployed,
    markDeployed = writeDeployed,
    log = console.log,
}) => {
    if (ifChanged) {
        run({ cmd: 'git', args: ['fetch', '--quiet'] });
        const upstream = upstreamCommit();
        if (!hasPendingDeploy({ upstream, deployed: deployedCommit() })) {
            log(`Up to date at ${upstream.slice(0, 8)}; nothing to deploy.`);
            return;
        }
    }
    let pulled;
    for (const [i, step] of steps.entries()) {
        log(`\n==> [${i + 1}/${steps.length}] ${step.name}`);
        if (step.skip) log(`(skip) ${step.skip}`);
        else if (step.wait) await wait(step.wait);
        else run(step);
        if (step.name === 'Pull') pulled = upstreamCommit();
    }
    markDeployed(pulled);
    log('\nDeploy finished.');
};

const main = async () => {
    const ifChanged = process.argv.includes(IF_CHANGED_FLAG);
    const steps = buildSteps({ hasPrebuild: existsSync(PREBUILD_SCRIPT), hasPurge: existsSync(PURGE_SCRIPT) });
    await runLocked({ lock: { path: gitPath(DEPLOY_LOCK) }, ifChanged }, () => deploy({ ifChanged, steps }));
};

if (import.meta.main) {
    main().catch((err) => {
        console.error(`\nDeploy failed: ${err.message}`);
        process.exit(1);
    });
}
