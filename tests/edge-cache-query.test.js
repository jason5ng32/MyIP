// Tests for server/edge-cache-query.js — which static-layer pages keep their
// edge TTL by query string: none, or a lone `hl`, the shapes the deploy purge
// covers; anything else is served no-store.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isEdgeCacheableQuery } from '../server/edge-cache-query.js';

describe('isEdgeCacheableQuery', () => {
    it('caches a bare URL', () => {
        assert.equal(isEdgeCacheableQuery({}), true);
        assert.equal(isEdgeCacheableQuery(undefined), true);
    });

    it('caches a lone hl, which the deploy purges', () => {
        assert.equal(isEdgeCacheableQuery({ hl: 'en-US' }), true);
        assert.equal(isEdgeCacheableQuery({ hl: '' }), true);
    });

    it('never caches a repeated hl', () => {
        assert.equal(isEdgeCacheableQuery({ hl: ['en', 'zh'] }), false);
    });

    it('never caches any other parameter, alone or beside hl', () => {
        assert.equal(isEdgeCacheableQuery({ about: 'acknowledgement' }), false);
        assert.equal(isEdgeCacheableQuery({ hl: 'en-US', about: 'acknowledgement' }), false);
        assert.equal(isEdgeCacheableQuery({ utm_source: 'newsletter' }), false);
        assert.equal(isEdgeCacheableQuery({ theme: 'dark' }), false);
    });
});
