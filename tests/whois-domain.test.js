// Tests for frontend/utils/features/whois-domain.js — which domain the Whois
// tool asks the registry about.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseWhoisDomain } from '../frontend/utils/features/whois-domain.js';

describe('parseWhoisDomain', () => {
    it('keeps the registered name under a multi-label suffix', () => {
        assert.equal(parseWhoisDomain('bbc.co.uk'), 'bbc.co.uk');
        assert.equal(parseWhoisDomain('abc.net.au'), 'abc.net.au');
        assert.equal(parseWhoisDomain('uol.com.br'), 'uol.com.br');
    });

    it('drops subdomains, scheme, port and path', () => {
        assert.equal(parseWhoisDomain('www.example.com'), 'example.com');
        assert.equal(parseWhoisDomain('https://www.bbc.co.uk/news'), 'bbc.co.uk');
        assert.equal(parseWhoisDomain('http://a.b.example.com:8080/?q=1'), 'example.com');
    });

    it('ignores suffixes run by companies, which registries know as plain domains', () => {
        assert.equal(parseWhoisDomain('jason5ng32.github.io'), 'github.io');
    });

    it('passes a suffix entered on its own through', () => {
        assert.equal(parseWhoisDomain('co.uk'), 'co.uk');
    });

    it('handles internationalized names', () => {
        assert.equal(parseWhoisDomain('www.президент.рф'), 'xn--d1abbgf6aiiy.xn--p1ai');
    });

    it('rejects input without a domain', () => {
        for (const input of ['', 'localhost', '8.8.8.8', '2001:4860:4860::8888', 'not a domain']) {
            assert.equal(parseWhoisDomain(input), false, input);
        }
    });
});
