// Exercise the real status store and fetch wrapper offline with a virtual clock.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { after, test } from 'node:test';
import { setImmediate as flush } from 'node:timers/promises';
import { STATUS_PROVIDERS } from '../server/service-status-providers.js';

const hook = registerHooks({
    load(url, context, next) {
        const source = url.endsWith('/server/logger.js')
            ? 'export default { info() {}, warn() {}, debug() {}, error() {} };'
            : url.endsWith('/server/sentry-cron.js')
                ? 'export const withCronMonitor = (name, fn) => fn();'
                : null;
        return source ? { format: 'module', source, shortCircuit: true } : next(url, context);
    },
});
after(() => hook.deregister());

const endpoints = STATUS_PROVIDERS.flatMap(({ api, platform }) => [
    `${api}/api/v2/summary.json`, `${api}/api/v2/incidents.json`,
    ...(platform === 'incident.io' ? [`${api}/proxy/${new URL(api).host}`] : []),
]);
const ok = (indicator = 'none') => ({
    ok: true,
    json: async () => ({ status: { indicator }, incidents: [{ id: 'a', started_at: '2026-01-01T00:00:00Z' }] }),
});

const setup = async (t, respond = () => ok()) => {
    const starts = [];
    t.mock.timers.enable({ apis: ['Date', 'setTimeout', 'setInterval'], now: 0 });
    t.mock.method(performance, 'now', () => Date.now());
    t.mock.method(globalThis, 'fetch', async (url, { signal }) => {
        starts.push({ at: Date.now(), url });
        return respond(url, signal);
    });
    const tick = async (ms) => {
        t.mock.timers.tick(ms);
        await flush();
    };
    const steps = async (count) => {
        for (let i = 0; i < count; i++) await tick(250);
    };
    const store = await import(`../server/service-status-store.js?test=${encodeURIComponent(t.name)}`);
    return { store, starts, tick, steps };
};

test('boot, direct calls and a late polling tick share a single paced round', async (t) => {
    const { store, starts, tick, steps } = await setup(t);
    const boot = store.bootstrapServiceStatus();
    const round = store.refreshServiceStatus();
    store.startServiceStatusPolling();
    await tick(0);
    assert.equal(starts.length, 1);
    await tick(300_000); // A blocked event loop must not release overdue work in bulk.
    assert.equal(starts.length, 2);
    assert.equal(store.refreshServiceStatus(), round);
    await tick(249);
    assert.equal(starts.length, 2);
    await tick(1);
    await steps(endpoints.length - 4);
    assert.equal(store.isServiceStatusPrimed(), false);
    await tick(250);
    await Promise.all([boot, round]);
    assert.deepEqual(starts.map((s) => s.url), endpoints);
    assert.ok(starts.slice(1).every((s, i) => s.at - starts[i].at >= 250));
    assert.equal(store.isServiceStatusPrimed(), true);
    await tick(600_000 - Date.now());
    assert.equal(starts.length, endpoints.length + 1);
    await steps(endpoints.length - 1);
    assert.equal(starts.length, 2 * endpoints.length);
});

for (const stage of ['headers', 'body']) {
    test(`four slots include ${stage} stalls and recover after consecutive timeouts`, async (t) => {
        let active = 0, peak = 0, aborted = 0;
        const { store, starts, tick, steps } = await setup(t, (url, signal) => {
            if (aborted === endpoints.length) return ok();
            peak = Math.max(peak, ++active);
            const stall = () => new Promise((resolve, reject) => {
                signal.addEventListener('abort', () => {
                    active--;
                    aborted++;
                    reject(signal.reason);
                }, { once: true });
            });
            return stage === 'headers' ? stall() : { ok: true, json: stall };
        });
        const round = store.refreshServiceStatus();
        await tick(0);
        const deadline = stage === 'headers' ? 8000 : 10_000;
        await steps(Math.ceil(endpoints.length / 4) * deadline / 250 + 3);
        assert.equal(starts[4].at, deadline);
        assert.equal(peak, 4);
        assert.equal(active, 0);
        assert.equal(aborted, endpoints.length);
        assert.ok((await round).providers.every((entry) => entry.indicator === 'unknown'));
        const retry = store.refreshServiceStatus();
        await tick(0);
        await steps(endpoints.length - 1);
        assert.equal((await retry).providers[0].indicator, 'none');
    });
}

test('back-to-back rounds preserve spacing, last good summaries and prior incidents', async (t) => {
    let mode = 'ok';
    const { store, starts, tick, steps } = await setup(t, (url) => {
        if (mode === 'ok') return ok();
        if (mode === 'summary') return { ok: false, status: 503 };
        if (url.endsWith('incidents.json')) throw new Error('network');
        return ok('minor');
    });
    const round = store.refreshServiceStatus();
    await tick(0);
    await steps(endpoints.length - 1);
    const first = (await round).providers[0];
    mode = 'summary';
    const failed = store.refreshServiceStatus();
    await tick(249);
    assert.equal(starts.length, endpoints.length);
    await tick(1);
    await steps(endpoints.length - 1);
    assert.equal((await failed).providers[0], first);
    mode = 'incidents';
    const partial = store.refreshServiceStatus();
    await tick(0);
    await steps(endpoints.length);
    const latest = (await partial).providers[0];
    assert.equal(latest.indicator, 'minor');
    assert.deepEqual(latest.incidents, first.incidents);
    assert.equal(latest.latestIssueAt, first.latestIssueAt);
});

test('a provider exception drains the round before a clean retry', async (t) => {
    const { store, starts, tick, steps } = await setup(t, (url) => {
        if (url !== endpoints[0] || starts.length > 1) return ok();
        return { ok: true, json: async () => ({ get status() { throw new Error('invalid summary'); } }) };
    });
    const first = store.refreshServiceStatus();
    const rejected = assert.rejects(first, /invalid summary/);
    await tick(0);
    await steps(endpoints.length - 2);
    assert.equal(store.refreshServiceStatus(), first);
    await tick(250);
    await rejected;
    assert.equal(store.isServiceStatusPrimed(), false);
    const retry = store.refreshServiceStatus();
    await tick(0);
    await steps(endpoints.length);
    assert.equal((await retry).providers.length, STATUS_PROVIDERS.length);
    assert.equal(starts.length, 2 * endpoints.length);
});
