// Tests for frontend/utils/features/browser-info/feature-value.js: stable
// JSON ignores key order, a group value covers only its counted rows (nulls
// included), and the overall value follows the fixed group order.

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { describe, it } from 'node:test';

import {
    stableStringify, sha256Hex, groupValueInput, groupFeatureValue, overallFeatureValue, valueDigest,
    GROUP_VALUE_LENGTH, OVERALL_VALUE_LENGTH,
} from '../frontend/utils/features/browser-info/feature-value.js';

const nodeSha = (text) => createHash('sha256').update(text).digest('hex');

describe('stableStringify', () => {
    it('sorts object keys at every depth and keeps array order', () => {
        assert.equal(stableStringify({ b: 1, a: { d: [2, 1], c: 'x' } }), '{"a":{"c":"x","d":[2,1]},"b":1}');
        assert.equal(stableStringify({ a: 1, b: 2 }), stableStringify({ b: 2, a: 1 }));
    });

    it('reads undefined and non-finite numbers as null', () => {
        assert.equal(stableStringify({ a: undefined, b: Number.NaN, c: null }), '{"a":null,"b":null,"c":null}');
        assert.equal(stableStringify(undefined), 'null');
    });
});

describe('hashing', () => {
    it('matches a reference SHA-256', async () => {
        assert.equal(await sha256Hex('browser-info'), nodeSha('browser-info'));
    });

    it('covers counted rows only, nulls included', () => {
        const rows = [
            { id: 'a', hashed: true, raw: 'x' },
            { id: 'b', hashed: false, raw: 'ignored' },
            { id: 'c', hashed: true, raw: null },
        ];
        assert.deepEqual(groupValueInput(rows), { a: 'x', c: null });
    });

    it('gives the same group value for the same counted readings', async () => {
        const rows = [{ id: 'a', hashed: true, raw: [1, 2] }, { id: 'b', hashed: false, raw: Math.random() }];
        const again = [{ id: 'b', hashed: false, raw: 'other' }, { id: 'a', hashed: true, raw: [1, 2] }];
        const value = await groupFeatureValue(rows);
        assert.equal(value.length, GROUP_VALUE_LENGTH);
        assert.match(value, /^[0-9a-f]+$/);
        assert.equal(value, await groupFeatureValue(again));
        assert.equal(value, nodeSha('{"a":[1,2]}').slice(0, GROUP_VALUE_LENGTH));
        assert.notEqual(value, await groupFeatureValue([{ id: 'a', hashed: true, raw: [2, 1] }]));
    });

    it('builds the overall value in the given order, over present groups only', async () => {
        const order = ['system', 'language', 'rendering'];
        const value = await overallFeatureValue({ language: 'bbbbbbbb', system: 'aaaaaaaa' }, order);
        assert.equal(value.length, OVERALL_VALUE_LENGTH);
        assert.equal(value, nodeSha('[["system","aaaaaaaa"],["language","bbbbbbbb"]]').slice(0, OVERALL_VALUE_LENGTH));
        assert.notEqual(value, await overallFeatureValue({ system: 'bbbbbbbb', language: 'aaaaaaaa' }, order));
    });

    it('digests one value deterministically', async () => {
        assert.equal(await valueDigest({ b: 1, a: 2 }), await valueDigest({ a: 2, b: 1 }));
    });

    it('throws where Web Crypto is missing', async () => {
        const original = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
        Object.defineProperty(globalThis, 'crypto', { value: {}, configurable: true });
        try {
            await assert.rejects(sha256Hex('x'));
        } finally {
            Object.defineProperty(globalThis, 'crypto', original);
        }
    });
});
