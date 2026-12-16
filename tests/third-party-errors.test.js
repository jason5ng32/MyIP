// Tests for frontend/utils/third-party-errors.js, run through the SDK's own
// integration: which events get the `third_party_code` tag. Invented frames.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { thirdPartyErrorFilterIntegration } from '@sentry/vue';
import { thirdPartyTagOptions } from '../frontend/utils/third-party-errors.js';

const KEY = 'test-app';
const PAGE = 'https://example.com/';
const APP = 'https://example.com/assets/index.js';
const SDK = 'https://example.com/assets/sentry-init.js';

// The SDK copies the key onto the frames of a stamped chunk (/assets/ here).
const frame = (filename, fn = 'fn') => ({
    filename,
    function: fn,
    lineno: 1,
    colno: 1,
    ...(filename.includes('/assets/') && {
        module_metadata: { [`_sentryBundlerPluginAppKey:${KEY}`]: true },
    }),
});

const eventWith = (...frames) => ({
    exception: { values: [{ type: 'TypeError', value: 'boom', stacktrace: { frames } }] },
});

const client = { getOptions: () => ({ stackParser: () => [] }) };
const isTagged = (event, hint = {}) => {
    const result = thirdPartyErrorFilterIntegration(thirdPartyTagOptions(KEY))
        .processEvent(event, hint, client);
    assert.ok(result, 'the event is never dropped');
    return result.tags?.third_party_code === true;
};

describe('third-party error tag', () => {
    it('tags a stack without any frame of ours', () => {
        assert.equal(isTagged(eventWith(frame('<anonymous>'), frame('<anonymous>'))), true);
        assert.equal(isTagged(eventWith(frame('chrome-extension://abc/inject.js'))), true);
        assert.equal(isTagged(eventWith(frame(PAGE))), true);
    });

    it('leaves a stack with one frame of ours alone', () => {
        assert.equal(isTagged(eventWith(frame(APP))), false);
        assert.equal(isTagged(eventWith(frame(APP), frame('chrome-extension://abc/inject.js'))), false);
    });

    it('leaves events without frames alone', () => {
        assert.equal(isTagged({ message: 'console text' }), false);
        assert.equal(isTagged({ exception: { values: [{ type: 'UnhandledRejection', value: 'x' }] } }), false);
    });

    it("does not count the SDK's timer / listener wrapper as ours", () => {
        const wrapper = frame(SDK, 'sentryWrapped');
        assert.equal(isTagged(eventWith(wrapper, frame('<anonymous>'))), true);
        assert.equal(isTagged(eventWith(wrapper, frame(APP))), false);
    });

    it("does not count the SDK's fetch wrapper as ours", () => {
        const hint = { originalException: { __sentry_fetch_frame__: true } };
        const wrapper = frame(SDK, 'Object.apply');
        assert.equal(isTagged(eventWith(frame('<anonymous>'), wrapper), hint), true);
        assert.equal(isTagged(eventWith(frame(APP), wrapper), hint), false);
    });
});
