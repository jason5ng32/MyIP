// Scheduling of the Service Status poller: the boot round starts every
// provider at once, scheduled rounds start one provider per 500 ms and keep
// serving the previous snapshot until the round ends.

import { afterEach, beforeEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';

import { STATUS_PROVIDERS } from '../server/service-status-providers.js';
import {
    bootstrapServiceStatus, getServiceStatusOverview, startServiceStatusPolling,
} from '../server/service-status-store.js';

const REFRESH_INTERVAL_MS = 5 * 60 * 1000;
const SPACING_MS = 500;

const realFetch = globalThis.fetch;
let requested;

// Hosts requested so far, and a turn of the event loop for settled promises.
const hosts = () => new Set(requested.map((url) => new URL(url).host));
const hostsOf = (providers) => new Set(providers.map((p) => new URL(p.api).host));
const flush = () => new Promise((resolve) => setImmediate(resolve));

beforeEach(() => {
    requested = [];
    mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
    globalThis.fetch = async (url) => {
        requested.push(String(url));
        return { ok: true, json: async () => ({ status: { indicator: 'none' }, components: [], incidents: [] }) };
    };
});

afterEach(() => {
    mock.timers.reset();
    globalThis.fetch = realFetch;
});

test('boot starts every provider at once; scheduled rounds space them out', async () => {
    const boot = bootstrapServiceStatus();
    assert.deepEqual(hosts(), hostsOf(STATUS_PROVIDERS));
    await boot;
    const bootRequests = requested.length;
    const bootUpdatedAt = getServiceStatusOverview().updatedAt;
    assert.ok(bootUpdatedAt);

    requested = [];
    startServiceStatusPolling();
    mock.timers.tick(REFRESH_INTERVAL_MS);
    mock.timers.tick(0);
    await flush();
    assert.deepEqual(hosts(), hostsOf(STATUS_PROVIDERS.slice(0, 1)));

    for (let started = 2; started <= STATUS_PROVIDERS.length; started++) {
        assert.equal(getServiceStatusOverview().updatedAt, bootUpdatedAt);
        mock.timers.tick(SPACING_MS);
        await flush();
        assert.deepEqual(hosts(), hostsOf(STATUS_PROVIDERS.slice(0, started)));
    }

    assert.equal(requested.length, bootRequests);
    assert.notEqual(getServiceStatusOverview().updatedAt, bootUpdatedAt);
});
