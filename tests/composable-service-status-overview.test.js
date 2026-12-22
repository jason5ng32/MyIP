// Exercise startup backoff and the lifetime of a cached Service Status page.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setImmediate as flush } from 'node:timers/promises';
import { effectScope, ref } from 'vue';
import { useServiceStatusOverview } from '../frontend/composables/use-service-status-overview.js';

const snapshot = { providers: [{ id: 'github', indicator: 'none' }] };
const ready = () => Response.json(snapshot);
const starting = (delay = '30', status = 503) => new Response(null, {
    status, headers: delay === null ? {} : { 'Retry-After': delay },
});

const setup = (t, respond) => {
    t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 0 });
    const calls = [];
    t.mock.method(globalThis, 'fetch', (url, { signal }) => {
        assert.equal(url, '/api/service-status');
        calls.push(Date.now());
        return respond(calls.length, signal);
    });
    const active = ref(true);
    const scope = effectScope();
    const read = scope.run(() => useServiceStatusOverview(active));
    t.after(() => scope.stop());
    const tick = async (ms) => {
        t.mock.timers.tick(ms);
        await flush();
    };
    return { active, calls, read, scope, tick };
};

test('concurrent reads share the startup wait and honor each Retry-After', async (t) => {
    const { read, calls, tick } = setup(t, (n) => [starting(), starting('2'), ready()][n - 1]);
    const first = read();
    await flush();
    await tick(29_999);
    assert.deepEqual(calls, [0]);
    assert.equal(read(), first);
    await tick(1);
    await tick(1_999);
    assert.deepEqual(calls, [0, 30_000]);
    await tick(1);
    assert.deepEqual(await first, snapshot);
    assert.deepEqual(calls, [0, 30_000, 32_000]);
});

test('a cached page waits only for the remaining delay and does no background reads', async (t) => {
    const { active, read, calls, tick } = setup(t, (n) => n < 3 ? starting() : ready());
    const result = read();
    await flush();
    await tick(2_000);
    active.value = false;
    await tick(25_000);
    active.value = true;
    await tick(2_999);
    assert.equal(calls.length, 1);
    await tick(1);
    active.value = false;
    await tick(50_000);
    assert.deepEqual(calls, [0, 30_000]);
    active.value = true;
    await tick(0);
    assert.deepEqual(await result, snapshot);
    assert.deepEqual(calls, [0, 30_000, 80_000]);
});

test('mounting in an inactive branch does not consume the startup budget', async (t) => {
    const { active, read, calls, tick } = setup(t, (n) => n === 1 ? starting() : ready());
    active.value = false;
    const result = read();
    await tick(360_000);
    assert.deepEqual(calls, []);
    active.value = true;
    await tick(0);
    await tick(30_000);
    assert.deepEqual(await result, snapshot);
    assert.deepEqual(calls, [360_000, 390_000]);
});

test('no automatic retry without a bounded startup delay, and fresh reads can recover', async (t) => {
    const failures = [starting(null), starting('0'), starting('1.5'), starting('bad'),
        starting('301'), starting('30', 429), starting('30', 500)];
    const { read, calls } = setup(t, () => failures.shift() ?? ready());
    for (const { status } of [...failures]) {
        await assert.rejects(read(), new RegExp(`status ${status}`));
    }
    assert.deepEqual(await read(), snapshot);
    assert.equal(calls.length, 8);
});

test('repeated 503s have a retry limit and a five-minute wait budget', async (t) => {
    const { read, calls, tick } = setup(t, (n) => starting(n <= 11 ? '1' : '151'));
    const limit = assert.rejects(read(), /status 503/);
    await flush();
    for (let i = 0; i < 10; i++) await tick(1000);
    await limit;
    assert.equal(calls.length, 11);
    const budget = assert.rejects(read(), /status 503/);
    await flush();
    await tick(151_000);
    await budget;
    assert.equal(calls.length, 13);
});

test('disposing the view cancels both a pending retry and an in-flight request', async (t) => {
    const { read, scope, calls, tick } = setup(t, (n, signal) => n === 1 ? starting()
        : new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason))));
    const delayed = assert.rejects(read(), { name: 'AbortError' });
    await flush();
    scope.stop();
    await delayed;
    await tick(60_000);
    assert.deepEqual(calls, [0]);

    const other = effectScope();
    const load = other.run(() => useServiceStatusOverview());
    const loading = assert.rejects(load(), { name: 'AbortError' });
    other.stop();
    await loading;
    assert.equal(calls.length, 2);
});
