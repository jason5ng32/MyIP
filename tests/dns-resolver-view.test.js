// Covers the DNS Resolution tool's answer grouping and table shaping
// (frontend/utils/features/dns-resolver-view.js) on fixture rows.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
    answerGroupTables, answerKey, answerValues, groupDnsAnswers, ipOwner, normalizeAnswerValue, resolverTableRows, unquoteTxt,
} from '../frontend/utils/features/dns-resolver-view.js';

const row = (provider, type, result, extra = {}) => ({
    id: provider.toLowerCase(), provider, country: 'ZZ', type, result, status: 'ok', ...extra,
});
const failedRow = (provider, type, status, code) => ({
    id: provider.toLowerCase(), provider, country: 'ZZ', type, result: 'N/A', status, code, ttl: null,
});
const providersOf = (group) => group.rows.map((r) => `${r.provider}/${r.type}`);

describe('answer values', () => {
    it('takes arrays as they are and splits the joined MX / CAA strings', () => {
        assert.deepEqual(answerValues(['192.0.2.1', '', 7], 'A'), ['192.0.2.1']);
        assert.deepEqual(answerValues('10 mx1.example., 20 mx2.example.', 'MX'), ['10 mx1.example.', '20 mx2.example.']);
        assert.deepEqual(
            answerValues('0 issue "ca.example", 0 iodef "mailto:a@example.test, b@example.test"', 'CAA'),
            ['0 issue "ca.example"', '0 iodef "mailto:a@example.test, b@example.test"'],
        );
        assert.deepEqual(answerValues('ns.example. host.example. 1 2 3 4 5', 'SOA'), ['ns.example. host.example. 1 2 3 4 5']);
        assert.deepEqual(answerValues('N/A', 'A'), []);
        assert.deepEqual(answerValues(undefined, 'A'), []);
    });

    it('unquotes TXT character-strings and joins them', () => {
        assert.equal(unquoteTxt('"v=spf1 -all"'), 'v=spf1 -all');
        assert.equal(unquoteTxt('"v=DKIM1; p=abc" "def"'), 'v=DKIM1; p=abcdef');
        assert.equal(unquoteTxt('"say \\"hi\\""'), 'say "hi"');
        assert.equal(unquoteTxt('v=spf1 -all'), 'v=spf1 -all');
        assert.equal(unquoteTxt('"unbalanced'), '"unbalanced');
    });

    it('normalizes IPv6 spelling, name case and TXT quoting', () => {
        assert.equal(normalizeAnswerValue('2001:DB8:0:0:0:0:0:1', 'AAAA'), '2001:db8::1');
        assert.equal(normalizeAnswerValue('Alias.Example.TEST.', 'CNAME'), 'alias.example.test.');
        assert.equal(normalizeAnswerValue('"hello"', 'TXT'), 'hello');
        assert.equal(normalizeAnswerValue('Hello', 'TXT'), 'Hello');
    });

    it('keys an answer set regardless of order and repeats', () => {
        assert.equal(answerKey(['192.0.2.2', '192.0.2.1', '192.0.2.1'], 'A'), answerKey(['192.0.2.1', '192.0.2.2'], 'A'));
        assert.notEqual(answerKey(['192.0.2.1'], 'A'), answerKey(['192.0.2.1', '192.0.2.2'], 'A'));
    });
});

describe('grouping by answer', () => {
    it('puts one provider\'s UDP and DoH rows in one group for every type', () => {
        const pairs = [
            ['A', ['192.0.2.2', '192.0.2.1'], ['192.0.2.1', '192.0.2.2']],
            ['AAAA', ['2001:db8::1'], ['2001:DB8:0:0::1']],
            ['TXT', ['v=spf1 -all', 'site-verification=abc'], ['"site-verification=abc"', '"v=spf1 -all"']],
            ['TXT', ['v=DKIM1; p=abcdef'], ['"v=DKIM1; p=abc" "def"']],
            ['CNAME', ['alias.example.test.'], ['Alias.Example.Test.']],
            ['NS', ['ns1.example.test.', 'ns2.example.test.'], ['NS2.example.test.', 'ns1.example.test.']],
            ['MX', '10 mx1.example.test., 20 mx2.example.test.', ['20 mx2.example.test.', '10 MX1.example.test.']],
            ['SOA', 'ns.example.test. host.example.test. 1 2 3 4 5', ['ns.example.test. host.example.test. 1 2 3 4 5']],
            ['CAA', '0 issue "ca.example", 0 iodef "mailto:sec@example.test"', ['0 iodef "mailto:sec@example.test"', '0 issue "ca.example"']],
        ];
        for (const [type, udp, doh] of pairs) {
            const { groups, failed } = groupDnsAnswers([row('One', 'udp', udp), row('One', 'doh', doh)], type);
            assert.equal(groups.length, 1, `${type}: ${JSON.stringify(groups.map((g) => g.key))}`);
            assert.equal(groups[0].rows.length, 2, type);
            assert.equal(failed.length, 0, type);
        }
    });

    it('sorts groups by resolver count, then first appearance, keeping display values as returned', () => {
        const rows = [
            row('One', 'udp', ['192.0.2.9']),
            row('Two', 'udp', ['192.0.2.1', '192.0.2.2']),
            row('Three', 'udp', ['192.0.2.8']),
            row('Two', 'doh', ['192.0.2.2', '192.0.2.1']),
            failedRow('Four', 'udp', 'timeout', 'TIMEOUT'),
        ];
        const { groups, failed } = groupDnsAnswers(rows, 'A');
        assert.deepEqual(groups.map(providersOf), [['Two/udp', 'Two/doh'], ['One/udp'], ['Three/udp']]);
        assert.deepEqual(groups[0].values, ['192.0.2.1', '192.0.2.2']);
        assert.deepEqual(failed.map((r) => r.provider), ['Four']);
    });

    it('keeps failed rows out of the groups, and reads an empty ok row as nodata', () => {
        const { groups, failed } = groupDnsAnswers([
            row('One', 'udp', []),
            failedRow('Two', 'doh', 'nxdomain', 'NXDOMAIN'),
            { provider: 'Legacy', type: 'udp', result: 'N/A' },
        ], 'A');
        assert.equal(groups.length, 0);
        assert.deepEqual(failed.map((r) => r.status), ['nodata', 'nxdomain', undefined]);
    });

    it('tolerates a missing row list', () => {
        assert.deepEqual(groupDnsAnswers(undefined, 'A'), { groups: [], failed: [] });
    });
});

describe('table rows', () => {
    const ipInfo = {
        '8.8.8.8': { country: 'ZZ', asn: 'AS64500', org: 'Example Net' },
        '1.1.1.1': { country: 'ZZ', asn: 'AS64501', org: null },
    };

    it('attaches the owner of a known address only', () => {
        assert.deepEqual(ipOwner('8.8.8.8', 'A', ipInfo), { country: 'ZZ', asn: 'AS64500', org: 'Example Net' });
        assert.equal(ipOwner('0.0.0.0', 'A', ipInfo), null);
        assert.equal(ipOwner('8.8.8.8', 'TXT', ipInfo), null);
        assert.equal(ipOwner('8.8.8.8', 'A', undefined), null);
        assert.equal(ipOwner('constructor', 'A', {}), null);
    });

    it('lists one record per table row for each resolver, failed rows without records', () => {
        const rows = [
            row('One', 'udp', ['8.8.8.8', '0.0.0.0', '8.8.8.8'], { ttl: 120 }),
            failedRow('Two', 'doh', 'timeout', 'TIMEOUT'),
            row('Three', 'udp', [], { ttl: null }),
        ];
        const table = resolverTableRows(rows, 'A', ipInfo);
        assert.deepEqual(table.map((entry) => [entry.key, entry.failed, entry.ttl]), [
            ['one-udp', false, 120], ['two-doh', true, null], ['three-udp', true, null],
        ]);
        assert.deepEqual(table[0].records, [
            { text: '8.8.8.8', owner: { country: 'ZZ', asn: 'AS64500', org: 'Example Net' } },
            { text: '0.0.0.0', owner: null },
        ]);
        assert.equal(table[1].row.status, 'timeout');
        assert.equal(table[2].row.status, 'nodata');
        assert.deepEqual(resolverTableRows(undefined, 'A', ipInfo), []);
    });

    it('splits a joined MX answer into one table row per record', () => {
        const [entry] = resolverTableRows([row('One', 'udp', '10 a.example., 20 b.example.')], 'MX', {});
        assert.deepEqual(entry.records.map((r) => r.text), ['10 a.example.', '20 b.example.']);
        assert.ok(entry.records.every((r) => r.owner === null));
    });

    it('shapes each answer group\'s records with their owners', () => {
        const grouped = groupDnsAnswers([
            row('One', 'udp', ['1.1.1.1']),
            row('One', 'doh', ['1.1.1.1']),
        ], 'A');
        const [group] = answerGroupTables(grouped.groups, 'A', ipInfo);
        assert.equal(group.rows.length, 2);
        assert.deepEqual(group.records, [{ text: '1.1.1.1', owner: { country: 'ZZ', asn: 'AS64501', org: null } }]);
    });
});
