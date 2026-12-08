// scripts/deploy.js — one ordered production deploy (`pnpm run deploy`):
// pull, install, the optional local pre-build script, build, restart both
// apps through pm2, wait for the static server to answer, then the optional
// local edge-cache purge script. Stops at the first failure, so a failed
// build never restarts, and nothing is purged before the new process serves.
// `pnpm run deploy --if-changed` (for a scheduler) fetches first and deploys
// only when the upstream commit is not the one last deployed here.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';

export const PREBUILD_SCRIPT = 'scripts/seo-content/build.js';
export const PURGE_SCRIPT = 'scripts/purge-index-cache.js';
export const IF_CHANGED_FLAG = '--if-changed';
// Holds the last commit deployed here; lives inside the git directory.
const DEPLOYED_MARKER = 'myip-deployed';
const ENV_FLAG = '--env-file-if-exists=.env';

// The ordered step list; optional scripts appear only when present.
// A `wait` step polls the static server instead of spawning a command.
export const buildSteps = ({ hasPrebuild, hasPurge, node = process.execPath }) => {
    const steps = [
        { name: 'Pull', cmd: 'git', args: ['pull', '--ff-only'] },
        { name: 'Install', cmd: 'pnpm', args: ['install', '--frozen-lockfile'] },
    ];
    if (hasPrebuild) steps.push({ name: 'Pre-build', cmd: node, args: [ENV_FLAG, PREBUILD_SCRIPT] });
    else steps.push({ name: 'Pre-build', skip: `${PREBUILD_SCRIPT} not found` });
    steps.push(
        { name: 'Build', cmd: 'pnpm', args: ['build'] },
        { name: 'Restart', cmd: 'pm2', args: ['startOrRestart', 'ecosystem.config.cjs', '--update-env'] },
        { name: 'Wait for the static server', wait: true },
    );
    if (hasPurge) steps.push({ name: 'Purge', cmd: node, args: [ENV_FLAG, PURGE_SCRIPT] });
    else steps.push({ name: 'Purge', skip: `${PURGE_SCRIPT} not found` });
    return steps;
};

// Same default as frontend-server.js.
export const frontendUrl = (env = process.env) =>
    `http://127.0.0.1:${parseInt(env.FRONTEND_PORT || 18966, 10)}/`;

// Resolves once `url` answers 200; rejects when `timeoutMs` runs out.
export const waitUntilReady = async ({
    url,
    fetchFn = fetch,
    sleep = delay,
    now = Date.now,
    timeoutMs = 60_000,
    intervalMs = 1_000,
}) => {
    const deadline = now() + timeoutMs;
    for (;;) {
        try {
            const res = await fetchFn(url, { signal: AbortSignal.timeout(intervalMs * 5) });
            if (res.status === 200) return;
        } catch {
            // not listening yet
        }
        if (now() >= deadline) throw new Error(`${url} did not answer 200 within ${timeoutMs / 1000}s`);
        await sleep(intervalMs);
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

const markerPath = () => capture('git', ['rev-parse', '--git-path', DEPLOYED_MARKER]);

const readDeployed = () => {
    const path = markerPath();
    return existsSync(path) ? readFileSync(path, 'utf8').trim() : '';
};

// Whether a scheduled run has work: a failed deploy leaves the marker
// behind, so the next run tries again.
export const hasPendingDeploy = ({ upstream, deployed }) => !upstream || upstream !== deployed;

const main = async () => {
    if (process.argv.includes(IF_CHANGED_FLAG)) {
        runCommand({ cmd: 'git', args: ['fetch', '--quiet'] });
        const upstream = capture('git', ['rev-parse', '@{u}']);
        if (!hasPendingDeploy({ upstream, deployed: readDeployed() })) {
            console.log(`Up to date at ${upstream.slice(0, 8)}; nothing to deploy.`);
            return;
        }
    }
    const steps = buildSteps({ hasPrebuild: existsSync(PREBUILD_SCRIPT), hasPurge: existsSync(PURGE_SCRIPT) });
    for (const [i, step] of steps.entries()) {
        console.log(`\n==> [${i + 1}/${steps.length}] ${step.name}`);
        if (step.skip) console.log(`(skip) ${step.skip}`);
        else if (step.wait) await waitUntilReady({ url: frontendUrl() });
        else runCommand(step);
    }
    writeFileSync(markerPath(), `${capture('git', ['rev-parse', 'HEAD'])}\n`);
    console.log('\nDeploy finished.');
};

if (import.meta.main) {
    main().catch((err) => {
        console.error(`\nDeploy failed: ${err.message}`);
        process.exit(1);
    });
}
