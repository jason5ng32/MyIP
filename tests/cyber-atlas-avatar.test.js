// Tests for frontend/utils/features/cyber-atlas/avatar-data-url.js: the poster
// avatar's load, whose one deadline covers headers, body and conversion.

import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { loadAvatarDataUrl } from '../frontend/utils/features/cyber-atlas/avatar-data-url.js';

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

const URL_UNDER_TEST = 'https://avatar.example/a.png';
const never = () => new Promise(() => {});
const toDataUrl = async (blob) => `data:${blob}`;

describe('loadAvatarDataUrl', () => {
    it('resolves with the converted body, sending no referrer or credentials', async () => {
        let sent;
        globalThis.fetch = async (url, init) => {
            sent = { url, ...init };
            return { ok: true, blob: async () => 'body' };
        };
        assert.equal(await loadAvatarDataUrl(URL_UNDER_TEST, { timeoutMs: 1000, toDataUrl }), 'data:body');
        assert.equal(sent.url, URL_UNDER_TEST);
        assert.equal(sent.referrerPolicy, 'no-referrer');
        assert.equal(sent.credentials, 'omit');
        assert.equal(sent.signal.aborted, false);
    });

    it('gives up and aborts when the headers, the body or the conversion stalls', async () => {
        const stalls = {
            headers: { fetch: never, toDataUrl },
            body: { fetch: async () => ({ ok: true, blob: never }), toDataUrl },
            conversion: { fetch: async () => ({ ok: true, blob: async () => 'body' }), toDataUrl: never },
        };
        for (const [stage, stall] of Object.entries(stalls)) {
            let signal;
            globalThis.fetch = (url, init) => {
                signal = init.signal;
                return stall.fetch();
            };
            await assert.rejects(
                loadAvatarDataUrl(URL_UNDER_TEST, { timeoutMs: 10, toDataUrl: stall.toDataUrl }),
                /timed out after 10ms/,
                stage,
            );
            assert.equal(signal.aborted, true, stage);
        }
    });

    it('rejects on an HTTP error and on a network failure', async () => {
        globalThis.fetch = async () => ({ ok: false, status: 404 });
        await assert.rejects(loadAvatarDataUrl(URL_UNDER_TEST, { timeoutMs: 1000, toDataUrl }), /Avatar HTTP 404/);
        globalThis.fetch = async () => { throw new TypeError('offline'); };
        await assert.rejects(loadAvatarDataUrl(URL_UNDER_TEST, { timeoutMs: 1000, toDataUrl }), /offline/);
    });
});
