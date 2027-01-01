// Tests for frontend/composables/use-browser-info.js and the fetch half of
// utils/features/browser-info/collect.js: one run builds the model with
// feature values and emits `browserinfo:finished` with the report payload;
// a failed trace only hides its card; a failed snapshot is an error.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { UAParser } from 'ua-parser-js';

import { useBrowserInfo } from '../frontend/composables/use-browser-info.js';
import { fetchConnectionTrace, TRACE_URL } from '../frontend/utils/features/browser-info/collect.js';

const UA = 'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0';
const SNAPSHOT = {
    ua: UA,
    uaResult: JSON.parse(JSON.stringify(new UAParser(UA).getResult())),
    chResult: JSON.parse(JSON.stringify(new UAParser(UA).getResult().withClientHints())),
    clientHints: { osVersion: false, architecture: false },
    maxTouchPoints: 0,
    languages: ['en-US'],
    timeZone: 'UTC',
    screen: { width: 1920, height: 1080, pixelRatio: 1 },
    media: {},
    hardware: { cores: 8 },
    privacy: {},
    features: {},
    rendering: null,
};

const answer = (body, { ok = true, json = false } = {}) => async () => ({
    ok,
    text: async () => body,
    json: async () => (json ? body : JSON.parse(body)),
});

describe('useBrowserInfo', () => {
    it('builds the model, fills feature values and emits the report payload', async () => {
        const emitted = [];
        const { status, info, run } = useBrowserInfo({
            collect: async () => SNAPSHOT,
            fetchTrace: async () => ({ tls: 'TLSv1.3', kex: 'X25519' }),
            emit: (event, payload) => emitted.push({ event, payload }),
        });
        await run();
        assert.equal(status.value, 'finished');
        assert.equal(info.value.connection.tls, '1.3');
        assert.match(info.value.fingerprint.overall, /^[0-9a-f]{16}$/);
        assert.equal(emitted.length, 1);
        assert.equal(emitted[0].event, 'browserinfo:finished');
        assert.deepEqual(emitted[0].payload.userAgent.browser, { name: 'Firefox', version: '133.0' });
        assert.equal('connection' in emitted[0].payload.otherInfos, false);
    });

    it('hides the connection card when the trace answers null', async () => {
        const { status, info, run } = useBrowserInfo({
            collect: async () => SNAPSHOT,
            fetchTrace: async () => null,
            emit: () => {},
        });
        await run();
        assert.equal(status.value, 'finished');
        assert.equal(info.value.connection, null);
    });

    it('ends in error when the snapshot fails, emitting nothing', async () => {
        const realError = console.error;
        console.error = () => {};
        try {
            let emitted = 0;
            const { status, info, run } = useBrowserInfo({
                collect: async () => { throw new Error('boom'); },
                fetchTrace: async () => null,
                    emit: () => { emitted += 1; },
            });
            await run();
            assert.equal(status.value, 'error');
            assert.equal(info.value, null);
            assert.equal(emitted, 0);
        } finally {
            console.error = realError;
        }
    });
});

describe('trace fetch', () => {
    it('reads the fixed public endpoint, null for a non-trace or failed answer', async () => {
        const urls = [];
        const trace = await fetchConnectionTrace(async (url, init) => {
            urls.push([url, init.timeoutMs]);
            return answer('fl=1\ntls=TLSv1.3\nhttp=http/3\n')();
        });
        assert.equal(urls[0][0], TRACE_URL);
        assert.match(TRACE_URL, /^https:\/\/[^/]+\/cdn-cgi\/trace$/);
        assert.ok(urls[0][1] > 0);
        assert.deepEqual(trace, { tls: 'TLSv1.3', kex: null });
        assert.equal(await fetchConnectionTrace(answer('<!doctype html><html></html>')), null);
        assert.equal(await fetchConnectionTrace(answer('tls=TLSv1.3', { ok: false })), null);
        assert.equal(await fetchConnectionTrace(async () => { throw new Error('offline'); }), null);
    });

    it('gives up on a body that stalls after the headers', { timeout: 2000 }, async () => {
        let signal;
        const stalled = async (url, init) => {
            signal = init.signal;
            return {
                ok: true,
                text: () => new Promise((resolve, reject) => {
                    signal.addEventListener('abort', () => {
                        reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
                    }, { once: true });
                }),
            };
        };
        assert.equal(await fetchConnectionTrace(stalled, { timeoutMs: 20 }), null);
        assert.equal(signal.aborted, true);
    });
});
