// Accept-Encoding negotiation for precompressed assets
// (server/accept-encoding.js).

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseAcceptEncoding, pickEncoding } from '../server/accept-encoding.js';

const BOTH = ['br', 'gzip'];

describe('parseAcceptEncoding', () => {
    it('reads codings with their q-values, case-insensitively', () => {
        const parsed = parseAcceptEncoding('GZIP, deflate;q=0.5, Br;Q=0.8');
        assert.deepEqual([...parsed], [['gzip', 1], ['deflate', 0.5], ['br', 0.8]]);
    });

    it('drops entries with a malformed q and keeps the first entry per coding', () => {
        const parsed = parseAcceptEncoding('br;q=2, gzip;q=abc, gzip;q=0.3, deflate;q=0.1234');
        assert.deepEqual([...parsed], [['gzip', 0.3]]);
    });

    it('maps x-gzip onto gzip and tolerates whitespace and empty parts', () => {
        assert.deepEqual([...parseAcceptEncoding(' x-gzip ; q = 0.7 ,, ')], [['gzip', 0.7]]);
    });

    it('is empty for a missing header', () => {
        assert.equal(parseAcceptEncoding(undefined).size, 0);
    });
});

describe('pickEncoding', () => {
    it('prefers br over gzip at equal q', () => {
        assert.equal(pickEncoding('gzip, deflate, br, zstd', BOTH), 'br');
        assert.equal(pickEncoding('*', BOTH), 'br');
    });

    it('falls back to gzip when br is not accepted', () => {
        assert.equal(pickEncoding('gzip, deflate', BOTH), 'gzip');
        assert.equal(pickEncoding('br;q=0, gzip', BOTH), 'gzip');
        assert.equal(pickEncoding('br;q=0.000, *', BOTH), 'gzip');
    });

    it('honours a higher q for gzip', () => {
        assert.equal(pickEncoding('br;q=0.5, gzip;q=1', BOTH), 'gzip');
    });

    it('picks only from what is available', () => {
        assert.equal(pickEncoding('br, gzip', ['gzip']), 'gzip');
        assert.equal(pickEncoding('br', ['gzip']), null);
        assert.equal(pickEncoding('br, gzip', []), null);
    });

    it('accepts nothing for a missing, empty, identity-only or all-refusing header', () => {
        assert.equal(pickEncoding(undefined, BOTH), null);
        assert.equal(pickEncoding('', BOTH), null);
        assert.equal(pickEncoding('identity', BOTH), null);
        assert.equal(pickEncoding('br;q=0, gzip;q=0', BOTH), null);
        assert.equal(pickEncoding('*;q=0', BOTH), null);
    });

    it('serves uncompressed when identity is named with a higher q', () => {
        assert.equal(pickEncoding('identity, br;q=0.5, gzip;q=0.8', BOTH), null);
        assert.equal(pickEncoding('identity;q=0.6, *;q=0.5', BOTH), null);
        assert.equal(pickEncoding('br, gzip;q=0.2, identity;q=0.5', ['gzip']), null);
    });

    it('still compresses when identity ties, ranks lower or is refused', () => {
        assert.equal(pickEncoding('identity, gzip', BOTH), 'gzip');
        assert.equal(pickEncoding('identity;q=0.5, br;q=0.5', BOTH), 'br');
        assert.equal(pickEncoding('gzip, identity;q=0.5', BOTH), 'gzip');
        assert.equal(pickEncoding('gzip;q=0.1, identity;q=0', BOTH), 'gzip');
    });

    it('lets a named coding override `*`', () => {
        assert.equal(pickEncoding('*, br;q=0', BOTH), 'gzip');
        assert.equal(pickEncoding('*;q=0, gzip', BOTH), 'gzip');
    });
});
