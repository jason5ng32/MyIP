// Tests for the Rule Test's pure layer (frontend/utils/features/rule-test.js):
// run progress, the finished-run figures and the setup guide's snippets.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
    RULE_POLICY_PLACEHOLDER,
    RULE_SNIPPET_FORMATS,
    buildRuleSnippets,
    ruleTestProgress,
    summarizeRuleTest,
} from '../frontend/utils/features/rule-test.js';

const worker = (id, ip, country_code = '', org = '') => ({ id, ip, country_code, org });

describe('ruleTestProgress', () => {
    it('counts answered and pending entries with a rounded percent', () => {
        assert.deepEqual(ruleTestProgress(0, 12), { done: 0, pending: 12, total: 12, percent: 0 });
        assert.deepEqual(ruleTestProgress(5, 12), { done: 5, pending: 7, total: 12, percent: 42 });
        assert.deepEqual(ruleTestProgress(12, 12), { done: 12, pending: 0, total: 12, percent: 100 });
    });

    it('clamps out-of-range input', () => {
        assert.deepEqual(ruleTestProgress(15, 12), { done: 12, pending: 0, total: 12, percent: 100 });
        assert.deepEqual(ruleTestProgress(-1, 12), { done: 0, pending: 12, total: 12, percent: 0 });
        assert.deepEqual(ruleTestProgress(3, 0), { done: 0, pending: 0, total: 0, percent: 0 });
    });
});

describe('summarizeRuleTest', () => {
    it('counts distinct exits, regions and networks over answered entries', () => {
        const summary = summarizeRuleTest([
            worker(1, '192.0.2.1', 'JP', 'Example Net'),
            worker(2, '198.51.100.7', 'DE', 'Sample Hosting'),
            worker(3, '192.0.2.1', 'JP', 'Example Net'),
            worker(4, '2001:db8::1', 'JP', 'Demo Transit'),
        ]);
        assert.deepEqual(summary, {
            total: 4,
            answered: 4,
            failed: 0,
            exitCount: 3,
            countryCount: 2,
            networkCount: 3,
            ipv4Count: 3,
            ipv6Count: 1,
            sameExit: false,
        });
    });

    it('counts entries without a valid IP as failed and leaves them out of the figures', () => {
        const summary = summarizeRuleTest([
            worker(1, '192.0.2.1', 'JP', 'Example Net'),
            worker(2, 'Test Error', 'FR', 'Other Net'),
            worker(3, '192.0.2.1', 'JP', 'Example Net'),
            worker(4, ''),
        ]);
        assert.equal(summary.answered, 2);
        assert.equal(summary.failed, 2);
        assert.equal(summary.exitCount, 1);
        assert.equal(summary.countryCount, 1);
        assert.equal(summary.networkCount, 1);
        assert.equal(summary.ipv4Count, 2);
        assert.equal(summary.ipv6Count, 0);
        assert.equal(summary.sameExit, true);
    });

    it('skips a missing region or network', () => {
        const summary = summarizeRuleTest([worker(1, '192.0.2.1'), worker(2, '198.51.100.7', 'FR')]);
        assert.equal(summary.countryCount, 1);
        assert.equal(summary.networkCount, 0);
    });

    it('leaves an unknown organization out of the networks', () => {
        const summary = summarizeRuleTest([
            worker(1, '192.0.2.1', 'JP', 'N/A'),
            worker(2, '198.51.100.7', 'DE', 'Sample Hosting'),
        ]);
        assert.equal(summary.answered, 2);
        assert.equal(summary.networkCount, 1);
    });

    it('reports no exits when every entry failed', () => {
        const summary = summarizeRuleTest([worker(1, 'x'), worker(2, 'y')]);
        assert.equal(summary.exitCount, 0);
        assert.equal(summary.failed, 2);
        assert.equal(summary.sameExit, false);
    });

    it('accepts an empty run', () => {
        assert.deepEqual(summarizeRuleTest(), {
            total: 0, answered: 0, failed: 0, exitCount: 0, countryCount: 0, networkCount: 0, ipv4Count: 0, ipv6Count: 0, sameExit: false,
        });
    });
});

describe('buildRuleSnippets', () => {
    const hosts = ['a.example.com', 'b.example.com'];

    it('builds one rule per hostname with the placeholder', () => {
        const snippets = buildRuleSnippets(hosts);
        assert.equal(snippets.rules, 'DOMAIN,a.example.com,POLICY\nDOMAIN,b.example.com,POLICY');
        assert.equal(snippets.yaml, '- DOMAIN,a.example.com,POLICY\n- DOMAIN,b.example.com,POLICY');
        assert.equal(snippets.hosts, 'a.example.com\nb.example.com');
    });

    it('builds a valid JSON array with one rule object per line', () => {
        const { json } = buildRuleSnippets(hosts);
        assert.deepEqual(JSON.parse(json), [
            { domain: ['a.example.com'], outbound: 'POLICY' },
            { domain: ['b.example.com'], outbound: 'POLICY' },
        ]);
        assert.equal(json, [
            '[',
            '  { "domain": ["a.example.com"], "outbound": "POLICY" },',
            '  { "domain": ["b.example.com"], "outbound": "POLICY" }',
            ']',
        ].join('\n'));
        assert.deepEqual(JSON.parse(buildRuleSnippets([]).json), []);
    });

    it('covers every listed format and keeps an ASCII placeholder', () => {
        assert.deepEqual(Object.keys(buildRuleSnippets(hosts)).sort(), [...RULE_SNIPPET_FORMATS].sort());
        assert.match(RULE_POLICY_PLACEHOLDER, /^[A-Z]+$/);
    });

    it('takes a custom placeholder', () => {
        assert.equal(buildRuleSnippets(['a.example.com'], 'ROUTE').rules, 'DOMAIN,a.example.com,ROUTE');
    });
});
