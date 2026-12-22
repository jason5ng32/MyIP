// Exercise the status timer and snapshot lifetime with one offline provider.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { after, test } from 'node:test';
import { setImmediate as flush } from 'node:timers/promises';
import { cacheable } from '../server/cache-control.js';

const hook = registerHooks({
    load(url, context, next) {
        const source = url.endsWith('/server/service-status-providers.js')
            ? 'export const STATUS_PROVIDERS = [{ id: "fixture", api: "https://status.example" }];'
            : url.endsWith('/server/sentry-cron.js') ? 'export const withCronMonitor = (name, fn) => fn();'
                : null;
        return source ? { format: 'module', source, shortCircuit: true } : next(url, context);
    },
});
after(() => hook.deregister());

const setup = async (t, summary) => {
    const store = await import(`../server/service-status-store.js?case=${encodeURIComponent(t.name)}`);
    const starts = [];
    t.mock.timers.enable({ apis: ['Date', 'setTimeout', 'setInterval'], now: 0 });
    t.mock.method(performance, 'now', () => Date.now());
    t.mock.method(globalThis, 'fetch', async (url) => {
        if (url.endsWith('/incidents.json')) return { ok: true, json: async () => ({ incidents: [] }) };
        starts.push(Date.now());
        return { ok: true, json: summary };
    });
    const tick = async (ms) => {
        t.mock.timers.tick(ms);
        await flush();
    };
    return { store, starts, tick };
};

const healthy = { status: { indicator: 'none' } };

// Each read uses the same middleware as the overview and detail routes.
const cacheHeader = (store) => {
    const headers = { 'Cache-Control': 'no-store' };
    const res = {
        statusCode: 200, locals: {}, json() {},
        setHeader(name, value) { headers[name] = value; },
    };
    cacheable(store.serviceStatusMaxAge)({}, res, () => res.json({}));
    return headers['Cache-Control'];
};

test('polls from startup and never renews the cache lifetime of a pending snapshot', async (t) => {
    const first = Promise.withResolvers();
    const next = Promise.withResolvers();
    const { store, starts, tick } = await setup(t, () => starts.length === 1 ? first.promise : next.promise);
    store.startServiceStatusPolling();
    store.startServiceStatusPolling();
    await flush();
    assert.deepEqual(starts, [0]);
    assert.equal(store.isServiceStatusPrimed(), false);
    assert.equal(store.serviceStatusMaxAge(), 0);

    await tick(5000);
    first.resolve(healthy);
    await flush();
    const published = store.getServiceStatusOverview().updatedAt;
    assert.equal(Date.parse(published), 5000);
    assert.equal(cacheHeader(store), 'public, max-age=300');
    await tick(1);
    assert.equal(cacheHeader(store), 'public, max-age=299');
    await tick(294_998);
    assert.deepEqual(starts, [0]);
    await tick(1);
    assert.deepEqual(starts, [0, 300_000]);
    assert.equal(cacheHeader(store), 'public, max-age=5');

    await tick(4000);
    assert.equal(cacheHeader(store), 'public, max-age=1');
    await tick(1);
    assert.equal(cacheHeader(store), 'no-store');
    await tick(999);
    assert.equal(cacheHeader(store), 'no-store');
    assert.equal(store.getServiceStatusOverview().updatedAt, published);
    assert.equal(store.getProviderDetail('fixture').indicator, 'none');
    next.resolve({ status: { indicator: 'minor' } });
    await flush();
    assert.equal(store.getProviderDetail('fixture').indicator, 'minor');
    assert.equal(cacheHeader(store), 'public, max-age=300');
});

test('a pending first fill skips a tick without shifting the following tick', async (t) => {
    const first = Promise.withResolvers();
    const { store, starts, tick } = await setup(t, () => first.promise);
    store.startServiceStatusPolling();
    await flush();
    await tick(300_000);
    assert.deepEqual(starts, [0]);
    first.resolve(healthy);
    await flush();
    assert.equal(store.isServiceStatusPrimed(), true);
    await tick(300_000);
    assert.deepEqual(starts, [0, 600_000]);
    await tick(1000);
});

test('a failed first publication leaves the next scheduled attempt enabled', async (t) => {
    const { store, starts, tick } = await setup(t, async () => starts.length === 1
        ? { get status() { throw new Error('invalid summary'); } } : healthy);
    store.startServiceStatusPolling();
    await flush();
    await tick(1000);
    assert.equal(store.isServiceStatusPrimed(), false);
    assert.equal(cacheHeader(store), 'no-store');
    await tick(299_000);
    await tick(1000);
    assert.deepEqual(starts, [0, 300_000]);
    assert.equal(store.isServiceStatusPrimed(), true);
});
