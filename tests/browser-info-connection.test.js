// Tests for frontend/utils/features/browser-info/connection.js: only a real
// trace body yields the key exchange and TLS version (never the endpoint's
// HTTP / SNI setup), key-exchange names get their neutral label and TLS
// versions lose their prefix.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
    readConnectionTrace, keyExchangeKind, formatTlsVersion,
} from '../frontend/utils/features/browser-info/connection.js';

const TRACE = [
    'fl=1f1', 'h=example.test', 'ip=192.0.2.1', 'ts=1767225600.000', 'visit_scheme=https',
    'http=http/2', 'loc=XX', 'tls=TLSv1.3', 'sni=plaintext', 'kex=X25519MLKEM768', '',
].join('\n');

describe('readConnectionTrace', () => {
    it('picks the connection fields of a trace', () => {
        assert.deepEqual(readConnectionTrace(TRACE),
            { tls: 'TLSv1.3', kex: 'X25519MLKEM768' });
    });

    it('keeps missing fields null', () => {
        assert.deepEqual(readConnectionTrace('fl=1\ntls=TLSv1.2\n'), { tls: 'TLSv1.2', kex: null });
    });

    it('answers null for an HTML fallback, an empty body or no connection field', () => {
        assert.equal(readConnectionTrace('<!doctype html><meta name="a" content="tls=x">'), null);
        assert.equal(readConnectionTrace(''), null);
        assert.equal(readConnectionTrace('fl=1\nip=192.0.2.1\n'), null);
        assert.equal(readConnectionTrace('fl=1\nhttp=http/2\nsni=plaintext\n'), null);
        assert.equal(readConnectionTrace(undefined), null);
    });
});

describe('labels', () => {
    it('labels key-exchange groups without verdicts', () => {
        assert.equal(keyExchangeKind('X25519MLKEM768'), 'pq');
        assert.equal(keyExchangeKind('SecP256r1MLKEM768'), 'pq');
        assert.equal(keyExchangeKind('X25519Kyber768Draft00'), 'pqDraft');
        assert.equal(keyExchangeKind('X25519'), null);
        assert.equal(keyExchangeKind(null), null);
    });

    it('strips the TLS version prefix, other shapes raw', () => {
        assert.equal(formatTlsVersion('TLSv1.3'), '1.3');
        assert.equal(formatTlsVersion('TLSv1.2'), '1.2');
        assert.equal(formatTlsVersion('QUIC'), 'QUIC');
        assert.equal(formatTlsVersion(''), null);
        assert.equal(formatTlsVersion(null), null);
    });
});
