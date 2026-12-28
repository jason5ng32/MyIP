// Tests for frontend/utils/features/whois-domain.js — which hostname the Whois
// tool sends to the backend.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseWhoisDomain } from '../frontend/utils/features/whois-domain.js';

describe('parseWhoisDomain', () => {
    it('keeps the hostname as typed', () => {
        assert.equal(parseWhoisDomain('www.bbc.co.uk'), 'www.bbc.co.uk');
        assert.equal(parseWhoisDomain('bbc.co.uk'), 'bbc.co.uk');
    });

    it('drops scheme, port, path and surrounding whitespace', () => {
        assert.equal(parseWhoisDomain('https://www.bbc.co.uk/news'), 'www.bbc.co.uk');
        assert.equal(parseWhoisDomain('http://a.b.example.com:8080/?q=1'), 'a.b.example.com');
        assert.equal(parseWhoisDomain('example.com:8080/path'), 'example.com');
        assert.equal(parseWhoisDomain('  example.com \n'), 'example.com');
    });

    it('lowercases', () => {
        assert.equal(parseWhoisDomain('WWW.Example.COM'), 'www.example.com');
        assert.equal(parseWhoisDomain('HTTPS://Example.com'), 'example.com');
    });

    it('converts internationalized names to punycode', () => {
        assert.equal(parseWhoisDomain('www.президент.рф'), 'www.xn--d1abbgf6aiiy.xn--p1ai');
    });

    it('rejects input without a domain', () => {
        for (const input of ['', 'localhost', '8.8.8.8', '2001:4860:4860::8888', 'not a domain']) {
            assert.equal(parseWhoisDomain(input), false, input);
        }
    });
});
