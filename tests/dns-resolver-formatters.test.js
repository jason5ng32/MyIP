// Offline coverage for turning each transport's raw DNS answer into the one
// display string a result row shows — Node's Resolver objects and the DoH JSON
// envelope alike. No test performs a real lookup.

import assert from 'node:assert/strict';
import { Resolver } from 'node:dns/promises';
import { afterEach, describe, it } from 'node:test';

import {
    DNS_TYPE_CODES, buildIpInfo, dohRecords, formatCaaRecords, formatSoaRecord, minTtl, resolveDns, resolveDoh, withRootDot,
} from '../api/dns-resolver.js';
import { DNS_RECORD_TYPES } from '../common/dns-record-types.js';
import logger from '../server/logger.js';

const originalResolveCname = Resolver.prototype.resolveCname;
const originalFetch = globalThis.fetch;

afterEach(() => {
    Resolver.prototype.resolveCname = originalResolveCname;
    globalThis.fetch = originalFetch;
});

describe('UDP DNS Promise API', () => {
    const cases = [
        ['A', 'resolve4', [{ address: '192.0.2.1', ttl: 300 }, { address: '192.0.2.2', ttl: 120 }], ['192.0.2.1', '192.0.2.2']],
        ['AAAA', 'resolve6', [{ address: '2001:db8::1', ttl: 60 }], ['2001:db8::1']],
        ['TXT', 'resolveTxt', [['first', 'second'], ['third']], ['firstsecond', 'third']],
        ['CNAME', 'resolveCname', ['alias.example.test'], ['alias.example.test.']],
        ['NS', 'resolveNs', ['ns.example.test'], ['ns.example.test.']],
        ['MX', 'resolveMx', [{ priority: 10, exchange: 'mail.example.test' }], '10 mail.example.test.'],
        ['SOA', 'resolveSoa', {
            nsname: 'ns.example.test', hostmaster: 'hostmaster.example.test',
            serial: 1, refresh: 2, retry: 3, expire: 4, minttl: 5,
        }, 'ns.example.test. hostmaster.example.test. 1 2 3 4 5'],
        ['CAA', 'resolveCaa', [{ critical: 0, type: 'CAA', issue: 'ca.example.test' }], '0 issue "ca.example.test"'],
    ];

    for (const [type, method, records, expected] of cases) {
        it(`preserves ${type} results and queries the configured server`, async (t) => {
            for (const [, candidate] of cases) {
                t.mock.method(Resolver.prototype, candidate, async () => {
                    assert.fail(`Unexpected DNS method: ${candidate}`);
                });
            }
            const query = t.mock.method(Resolver.prototype, method, async () => records);
            const withTtl = type === 'A' || type === 'AAAA';
            assert.deepEqual(
                await resolveDns('example.test', type, 'Example DNS', '192.0.2.1'),
                withTtl
                    ? { result: expected, status: 'ok', ttl: Math.min(...records.map((r) => r.ttl)) }
                    : { result: expected, status: 'ok' },
            );
            assert.equal(query.mock.callCount(), 1);
            assert.deepEqual(query.mock.calls[0].arguments, withTtl ? ['example.test', { ttl: true }] : ['example.test']);
            assert.deepEqual(query.mock.calls[0].this.getServers(), ['192.0.2.1']);
        });
    }

    it('reports a missing TTL as null rather than guessing one', async (t) => {
        t.mock.method(Resolver.prototype, 'resolve4', async () => [{ address: '192.0.2.1' }]);
        assert.deepEqual(
            await resolveDns('example.test', 'A', 'Example DNS', '192.0.2.1'),
            { result: ['192.0.2.1'], status: 'ok', ttl: null },
        );
    });

    it('reports an empty result as nodata', async (t) => {
        t.mock.method(Resolver.prototype, 'resolve4', async () => []);
        assert.deepEqual(
            await resolveDns('example.test', 'A', 'Example DNS', '192.0.2.1'),
            { result: 'N/A', status: 'nodata', code: 'NODATA' },
        );
    });
});

describe('DNS resolver record formatting', () => {
    it('formats an SOA object in DNS presentation order, with the root dots the DoH path returns', () => {
        assert.equal(formatSoaRecord({
            nsname: 'ns1.example.com',
            hostmaster: 'hostmaster.example.com',
            serial: 2026082301,
            refresh: 3600,
            retry: 600,
            expire: 1209600,
            minttl: 300,
        }), 'ns1.example.com. hostmaster.example.com. 2026082301 3600 600 1209600 300');
    });

    it('formats standard and provider-specific CAA tags from each record shape', () => {
        assert.equal(formatCaaRecords([
            { critical: 0, type: 'CAA', issue: 'letsencrypt.org' },
            { critical: 128, type: 'CAA', issuewild: ';' },
            { critical: 0, type: 'CAA', iodef: 'mailto:security@example.com' },
            { critical: 1, type: 'CAA', customprovider: 'ca.example' },
        ]), [
            '0 issue "letsencrypt.org"',
            '128 issuewild ";"',
            '0 iodef "mailto:security@example.com"',
            '1 customprovider "ca.example"',
        ].join(', '));
    });

    it('drops a CAA record carrying no tag rather than rendering an undefined one', () => {
        assert.equal(formatCaaRecords([
            { critical: 0, type: 'CAA' },
            { critical: 0, type: 'CAA', issue: 'ca.example' },
        ]), '0 issue "ca.example"');
    });
});

describe('DoH answer selection', () => {
    it('knows the numeric type of every record type the tool offers', () => {
        for (const type of DNS_RECORD_TYPES) assert.ok(Number.isInteger(DNS_TYPE_CODES[type]), type);
    });

    it('keeps only the queried type, dropping the CNAME chain an aliased name carries', () => {
        const data = {
            Answer: [
                { type: 5, data: 'edge.example.net.' },
                { type: 5, data: 'node.example.org.' },
                { type: 1, data: '192.0.2.1' },
                { type: 1, data: '192.0.2.2' },
            ],
        };
        assert.deepEqual(dohRecords(data, 'A').map((r) => r.data), ['192.0.2.1', '192.0.2.2']);
        assert.deepEqual(dohRecords({ Answer: [{ type: 5, data: 'x.example.' }, { type: 28, data: '2001:db8::1' }] }, 'AAAA')
            .map((r) => r.data), ['2001:db8::1']);
        assert.deepEqual(dohRecords({ Answer: [{ type: 5, data: 'x.example.' }, { type: 16, data: '"v=spf1 -all"' }] }, 'TXT')
            .map((r) => r.data), ['"v=spf1 -all"']);
        assert.deepEqual(dohRecords({ Answer: [{ type: 5, data: 'x.example.' }, { type: 15, data: '10 mx.example.' }] }, 'MX')
            .map((r) => r.data), ['10 mx.example.']);
        assert.deepEqual(dohRecords({ Answer: [{ type: 5, data: 'x.example.' }, { type: 257, data: '0 issue "ca.example"' }] }, 'CAA')
            .map((r) => r.data), ['0 issue "ca.example"']);
    });

    it('keeps the CNAME itself for a CNAME query', () => {
        assert.deepEqual(dohRecords({ Answer: [{ type: 5, data: 'x.example.' }, { type: 1, data: '192.0.2.1' }] }, 'CNAME')
            .map((r) => r.data), ['x.example.']);
    });

    it('reports a CNAME-only answer to an A query as no records', async () => {
        globalThis.fetch = async () => new Response(JSON.stringify({
            Status: 0, Answer: [{ type: 5, data: 'edge.example.net.', TTL: 30 }],
        }), { status: 200 });
        assert.deepEqual(
            await resolveDoh('www.example.test', 'A', 'Example DoH', 'https://doh.example.test/resolve?'),
            { result: 'N/A', status: 'nodata', code: 'NODATA' },
        );
    });

    it('prefers the answer section', () => {
        const data = {
            Answer: [{ type: 1, data: '192.0.2.1' }],
            Authority: [{ type: 6, data: 'ns1.example.com. hostmaster.example.com. 1 2 3 4 5' }],
        };
        assert.deepEqual(dohRecords(data, 'A'), data.Answer);
    });

    it('skips a CNAME answer and takes the authority SOA for a SOA query on an aliased name', () => {
        const soa = { type: 6, data: 'ns1.example.com. hostmaster.example.com. 1 2 3 4 5' };
        assert.deepEqual(dohRecords({
            Answer: [{ type: 5, data: 'target.example.net.' }],
            Authority: [soa],
        }, 'SOA'), [soa]);
    });

    it('keeps a SOA answer at the zone apex', () => {
        const soa = { type: 6, data: 'ns1.example.com. hostmaster.example.com. 1 2 3 4 5' };
        assert.deepEqual(dohRecords({ Answer: [soa] }, 'SOA'), [soa]);
    });

    it('falls back to the authority SOA for a name below the zone apex', () => {
        const soa = { type: 6, data: 'ns1.example.com. hostmaster.example.com. 1 2 3 4 5' };
        assert.deepEqual(dohRecords({ Authority: [{ type: 2, data: 'ns1.example.com.' }, soa] }, 'SOA'), [soa]);
    });

    it('leaves the authority section alone for every other record type', () => {
        const data = { Authority: [{ type: 6, data: 'ns1.example.com. hostmaster.example.com. 1 2 3 4 5' }] };
        assert.deepEqual(dohRecords(data, 'A'), []);
        assert.deepEqual(dohRecords(data, 'MX'), []);
    });

    it('reports nothing when neither section carries an answer', () => {
        assert.deepEqual(dohRecords({}, 'SOA'), []);
        assert.deepEqual(dohRecords({ Answer: [] }, 'A'), []);
    });
});

describe('root-dot normalization', () => {
    it('adds the dot only when it is missing', () => {
        assert.equal(withRootDot('dns.google'), 'dns.google.');
        assert.equal(withRootDot('dns.google.'), 'dns.google.');
    });

    it('normalizes the UDP side, which Node returns bare', async () => {
        Resolver.prototype.resolveCname = async () => ['github.com'];
        assert.deepEqual(
            await resolveDns('www.github.com', 'CNAME', 'Example DNS', '192.0.2.1'),
            { result: ['github.com.'], status: 'ok' },
        );
    });

    it('normalizes the DoH side, whichever way the endpoint writes it', async () => {
        globalThis.fetch = async () => new Response(JSON.stringify({
            Status: 0,
            Answer: [{ type: 5, data: 'github.com' }, { type: 5, data: 'other.example.' }],
        }), { status: 200 });
        assert.deepEqual(
            await resolveDoh('www.github.com', 'CNAME', 'Example DoH', 'https://doh.example.test/resolve?'),
            { result: ['github.com.', 'other.example.'], status: 'ok' },
        );
    });

    it('leaves address- and text-valued answers untouched', async () => {
        globalThis.fetch = async () => new Response(JSON.stringify({
            Status: 0,
            Answer: [{ type: 1, data: '192.0.2.1' }],
        }), { status: 200 });
        assert.deepEqual(
            await resolveDoh('example.com', 'A', 'Example DoH', 'https://doh.example.test/resolve?'),
            { result: ['192.0.2.1'], status: 'ok', ttl: null },
        );
    });
});

describe('TTL', () => {
    it('picks the smallest usable TTL, or null', () => {
        assert.equal(minTtl([300, 60, 120]), 60);
        assert.equal(minTtl([0, 30]), 0);
        assert.equal(minTtl([undefined, 'x', -1, 90]), 90);
        assert.equal(minTtl([]), null);
        assert.equal(minTtl([undefined]), null);
    });

    it('carries the smallest DoH TTL on A / AAAA rows only', async () => {
        globalThis.fetch = async () => new Response(JSON.stringify({
            Status: 0,
            Answer: [
                { type: 5, data: 'edge.example.net.', TTL: 5 },
                { type: 1, data: '192.0.2.1', TTL: 240 },
                { type: 1, data: '192.0.2.2', TTL: 180 },
            ],
        }), { status: 200 });
        assert.deepEqual(
            await resolveDoh('example.test', 'A', 'Example DoH', 'https://doh.example.test/resolve?'),
            { result: ['192.0.2.1', '192.0.2.2'], status: 'ok', ttl: 180 },
        );

        globalThis.fetch = async () => new Response(JSON.stringify({
            Status: 0, Answer: [{ type: 16, data: 'v=spf1 -all', TTL: 3600 }],
        }), { status: 200 });
        assert.deepEqual(
            await resolveDoh('example.test', 'TXT', 'Example DoH', 'https://doh.example.test/resolve?'),
            { result: ['v=spf1 -all'], status: 'ok' },
        );
    });
});

describe('IP ownership', () => {
    const answer = (ip) => ({
        ip, city: 'Springfield', region: 'N/A', country: 'ZZ', country_code: 'ZZ',
        latitude: 1, longitude: 2, asn: ip.startsWith('8.') ? 'AS64500' : 'AS64501', org: ip.startsWith('8.') ? 'Example Net' : 'N/A',
    });
    const rows = [
        { status: 'ok', result: ['8.8.8.8', '1.1.1.1'] },
        { status: 'ok', result: ['1.1.1.1', '0.0.0.0', '192.0.2.1'] },
        { status: 'ok', result: ['2606:4700::1111'] },
        { status: 'servfail', result: 'N/A' },
        { status: 'ok', result: 'not-an-array' },
    ];

    it('looks up every distinct public IP once, passing lang through raw', () => {
        const calls = [];
        const source = { id: 'fixture', lookup: (ip, lang) => { calls.push([ip, lang]); return answer(ip); } };
        const info = buildIpInfo(rows, 'A', source, 'pt-BR');
        assert.deepEqual(calls, [['8.8.8.8', 'pt-BR'], ['1.1.1.1', 'pt-BR'], ['2606:4700::1111', 'pt-BR']]);
        assert.deepEqual(info, {
            '8.8.8.8': { country: 'ZZ', asn: 'AS64500', org: 'Example Net' },
            '1.1.1.1': { country: 'ZZ', asn: 'AS64501', org: null },
            '2606:4700::1111': { country: 'ZZ', asn: 'AS64501', org: null },
        });
    });

    it('answers nothing for record types without addresses', () => {
        const source = { id: 'fixture', lookup: () => assert.fail('no lookup expected') };
        for (const type of ['CNAME', 'MX', 'NS', 'TXT', 'SOA', 'CAA']) assert.deepEqual(buildIpInfo(rows, type, source), {});
    });

    it('leaves out an IP whose lookup throws, keeping the rest', (t) => {
        t.mock.method(logger, 'warn', () => {});
        const source = {
            id: 'fixture',
            lookup: (ip) => { if (ip === '8.8.8.8') throw new Error('corrupt record'); return answer(ip); },
        };
        assert.deepEqual(Object.keys(buildIpInfo(rows, 'AAAA', source)), ['1.1.1.1', '2606:4700::1111']);
        assert.equal(logger.warn.mock.callCount(), 1);
    });

    it('answers an empty map when the data is not loaded', () => {
        let calls = 0;
        const source = {
            id: 'fixture',
            lookup: () => { calls += 1; throw Object.assign(new Error('not ready'), { statusCode: 503 }); },
        };
        assert.deepEqual(buildIpInfo(rows, 'A', source), {});
        assert.equal(calls, 1);
    });
});
