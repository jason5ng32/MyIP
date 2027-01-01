// Tests for server/datasets/datasets.js — the dataset rows run through the engine
// (server/datasets/dataset-updater.js): the MaxMind row (two editions published
// together; the credential gate), the PeeringDB row (no decompression; a
// distill step; the Cloudflare-key gate), the ASPA row (one request that
// both names the version and carries the data), a decompressing CAIDA row, the IEEE
// MAC registries row (five plain files published together), and the rows
// reading the pre-engine updaters' state. Every row is re-pointed at a temp dir
// and `fetch` is stubbed: no network, nothing written into the repo's
// dataset directories.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { after, afterEach, describe, it } from 'node:test';

import * as tar from 'tar';

import { datasets, findPeeringdbDump, joinedIdentifier, hasMaxMindCredentials } from '../server/datasets/datasets.js';
import { updateDataset, isRowEnabled } from '../server/datasets/dataset-updater.js';
import { PEERINGDB_FILE, readPeeringdbIndex, expandNet, isPeeringdbLoaded } from '../server/datasets/peeringdb-db.js';
import { ASPA_FILE, readAspaIndex, isAspaLoaded } from '../server/datasets/aspa-db.js';
import { isAsOrgLoaded } from '../server/datasets/as-org-db.js';
import { isAsRelLoaded } from '../server/datasets/as-rel-db.js';
import { isMaxMindReady } from '../server/datasets/maxmind-service.js';
import { OUI_REGISTRIES, isOuiLoaded } from '../server/datasets/oui-db.js';
import { setUpstreamUserAgent } from '../common/fetch-with-timeout.js';

const realFetch = globalThis.fetch;
const ENV_KEYS = ['CLOUDFLARE_API_KEY', 'CLOUDFLARE_API', 'MAXMIND_ACCOUNT_ID', 'MAXMIND_LICENSE_KEY'];
const savedEnv = Object.fromEntries(ENV_KEYS.map((name) => [name, process.env[name]]));
afterEach(() => {
    globalThis.fetch = realFetch;
    for (const name of ENV_KEYS) {
        if (savedEnv[name] === undefined) delete process.env[name];
        else process.env[name] = savedEnv[name];
    }
});

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'myip-datasets-test-'));
after(() => fs.rmSync(root, { recursive: true, force: true }));

const row = (id) => datasets.find((dataset) => dataset.id === id);

// A row re-pointed at its own temp dir, with a recording reload.
const tempRow = (id, overrides = {}) => {
    const reloads = [];
    const dataset = {
        ...row(id),
        dir: fs.mkdtempSync(path.join(root, `${id}-`)),
        reload: (reason) => reloads.push(reason),
        ...overrides,
    };
    return { dataset, reloads };
};

// Minimal PeeringDB dump with a contact table beside the four wanted ones.
const DUMP = JSON.stringify({
    poc: { data: [{ net_id: 1, email: 'noc@example.net' }], meta: {} },
    net: { data: [{ id: 1, asn: 64500, policy_general: 'Open', info_types: ['NSP'], status: 'ok' }], meta: {} },
    ix: { data: [{ id: 10, name: 'AMS-IX', city: 'Amsterdam', country: 'NL', status: 'ok' }], meta: {} },
    netixlan: { data: [{ asn: 64500, ix_id: 10, speed: 100000, is_rs_peer: true, operational: true, status: 'ok' }], meta: {} },
    netfac: { data: [{ net_id: 1, fac_id: 20, name: 'NIKHEF', city: 'Amsterdam', country: 'NL', status: 'ok' }], meta: {} },
});

const LISTING = `<a href="md5.md5">md5.md5</a>
<a href="peeringdb_2_dump_2026_10_01.json">peeringdb_2_dump_2026_10_01.json</a>
<a href="peeringdb_2_dump_2026_10_02.json">peeringdb_2_dump_2026_10_02.json</a>`;

const BASE = 'https://publicdata.caida.org/datasets/peeringdb/';

// fetch stub over a URL → [status, body] map; records what was asked.
const stubFetch = (routes) => {
    const requested = [];
    globalThis.fetch = async (url) => {
        requested.push(String(url));
        const [status, body] = routes[String(url)] || [404, 'not found'];
        return new Response(body, { status });
    };
    return requested;
};

const peeringdbRoutes = () => ({
    [`${BASE}2026/10/`]: [200, LISTING],
    [`${BASE}2026/10/peeringdb_2_dump_2026_10_02.json`]: [200, DUMP],
});

describe('every row', () => {
    it('asks its reader whether a usable snapshot loaded, so the boot download repairs a refused file', () => {
        assert.equal(row('maxmind').isLoaded, isMaxMindReady);
        assert.equal(row('peeringdb').isLoaded, isPeeringdbLoaded);
        assert.equal(row('oui').isLoaded, isOuiLoaded);
        assert.equal(row('aspa').isLoaded, isAspaLoaded);
    });
});

describe('findPeeringdbDump', () => {
    it('takes the newest dump of the current UTC month', async () => {
        stubFetch(peeringdbRoutes());
        const remote = await findPeeringdbDump({ now: new Date('2026-10-20T00:00:00Z') });
        assert.deepEqual(remote, {
            url: `${BASE}2026/10/peeringdb_2_dump_2026_10_02.json`,
            identifier: 'peeringdb_2_dump_2026_10_02.json',
        });
    });

    it('falls back to the previous month before the first dump lands', async () => {
        const requested = stubFetch({ ...peeringdbRoutes(), [`${BASE}2026/11/`]: [200, '<html>empty</html>'] });
        const remote = await findPeeringdbDump({ now: new Date('2026-11-01T03:00:00Z') });
        assert.equal(remote.identifier, 'peeringdb_2_dump_2026_10_02.json');
        assert.deepEqual(requested, [`${BASE}2026/11/`, `${BASE}2026/10/`]);
        // Missing month directory (404) also falls back, across a year boundary.
        stubFetch({ [`${BASE}2025/12/`]: [200, LISTING.replaceAll('2026_10', '2025_12')] });
        assert.equal((await findPeeringdbDump({ now: new Date('2026-01-01T00:00:00Z') })).identifier,
            'peeringdb_2_dump_2025_12_02.json');
    });

    it('lists through fetchUpstream: project User-Agent, caller abort still honoured', async () => {
        const seen = [];
        globalThis.fetch = async (url, init = {}) => {
            seen.push(init);
            return new Response(LISTING);
        };
        setUpstreamUserAgent('MyIP/test');
        try {
            const caller = new AbortController();
            await findPeeringdbDump({ signal: caller.signal, now: new Date('2026-10-20T00:00:00Z') });
            assert.equal(seen.length, 1);
            assert.equal(seen[0].headers['User-Agent'], 'MyIP/test');
            assert.ok(seen[0].signal instanceof AbortSignal, 'a timeout-bearing signal is attached');
            assert.equal(seen[0].signal.aborted, false);
            caller.abort();
            assert.equal(seen[0].signal.aborted, true, 'aborting the caller aborts the listing');
        } finally {
            setUpstreamUserAgent(null);
        }
    });

    it('fails on a server error or when neither month has a dump', async () => {
        stubFetch({ [`${BASE}2026/10/`]: [503, 'busy'] });
        await assert.rejects(findPeeringdbDump({ now: new Date('2026-10-20T00:00:00Z') }), /HTTP 503/);
        stubFetch({});
        await assert.rejects(findPeeringdbDump({ now: new Date('2026-10-20T00:00:00Z') }), /No PeeringDB dump/);
    });
});

describe('peeringdb row', () => {
    it('is gated on the Cloudflare key; the CAIDA rows are not', () => {
        delete process.env.CLOUDFLARE_API_KEY;
        delete process.env.CLOUDFLARE_API;
        assert.equal(isRowEnabled(row('peeringdb')), false);
        assert.equal(isRowEnabled(row('as2org')), true);
        assert.equal(isRowEnabled(row('as-rel')), true);
        process.env.CLOUDFLARE_API_KEY = 'k';
        assert.equal(isRowEnabled(row('peeringdb')), true);
    });

    it('downloads without decompressing, distills, publishes only the index', async () => {
        stubFetch(peeringdbRoutes());
        const { dataset, reloads } = tempRow('peeringdb', {
            findRemote: (opts) => findPeeringdbDump({ ...opts, now: new Date('2026-10-20T00:00:00Z') }),
            validate: async () => {}, // the real floor (20k networks) is tested below
        });
        const result = await updateDataset(dataset);
        assert.deepEqual(result, { updated: true, identifier: 'peeringdb_2_dump_2026_10_02.json' });
        assert.deepEqual(reloads, ['auto update']);

        const files = fs.readdirSync(dataset.dir).sort();
        assert.deepEqual(files, ['.dataset-state.json', PEERINGDB_FILE]);
        const published = fs.readFileSync(path.join(dataset.dir, PEERINGDB_FILE), 'utf8');
        assert.equal(published.includes('@'), false, 'no contact data');
        const record = expandNet(readPeeringdbIndex(path.join(dataset.dir, PEERINGDB_FILE)), 64500);
        assert.deepEqual(record.ixs, [{ name: 'AMS-IX', city: 'Amsterdam', country: 'NL', speed: 100000, rsPeer: true }]);

        // Same dump again → nothing to do.
        assert.deepEqual(await updateDataset(dataset), { updated: false, reason: 'not-modified' });
    });

    it('refuses to publish an index below the network floor', async () => {
        stubFetch(peeringdbRoutes());
        const { dataset, reloads } = tempRow('peeringdb', {
            findRemote: (opts) => findPeeringdbDump({ ...opts, now: new Date('2026-10-20T00:00:00Z') }),
        });
        await assert.rejects(updateDataset(dataset), /only 1 networks/);
        assert.deepEqual(fs.readdirSync(dataset.dir), []);
        assert.deepEqual(reloads, []);
    });

    it('reports a dump that cannot be distilled', async () => {
        stubFetch({ ...peeringdbRoutes(), [`${BASE}2026/10/peeringdb_2_dump_2026_10_02.json`]: [200, DUMP.slice(0, 200)] });
        const { dataset } = tempRow('peeringdb', {
            findRemote: (opts) => findPeeringdbDump({ ...opts, now: new Date('2026-10-20T00:00:00Z') }),
        });
        await assert.rejects(updateDataset(dataset), /peeringdb distill failed: truncated/);
    });
});

describe('aspa row', () => {
    const SNAPSHOT_URL = 'https://api.cloudflare.com/client/v4/radar/bgp/rpki/aspa/snapshot';
    const snapshot = (size, dataTime = '2026-10-02T02:00:00Z') => JSON.stringify({
        success: true,
        result: {
            aspaObjects: Array.from({ length: size }, (_, i) => ({ customerAsn: 4200000000 + i, providers: [64501, 64500] })),
            meta: { dataTime },
        },
    });

    it('is gated on the Cloudflare key', () => {
        delete process.env.CLOUDFLARE_API_KEY;
        delete process.env.CLOUDFLARE_API;
        assert.equal(isRowEnabled(row('aspa')), false);
        process.env.CLOUDFLARE_API_KEY = 'k';
        assert.equal(isRowEnabled(row('aspa')), true);
    });

    it('publishes the distilled snapshot from a single request', async () => {
        const requested = stubFetch({ [SNAPSHOT_URL]: [200, snapshot(3000)] });
        const { dataset, reloads } = tempRow('aspa');
        assert.deepEqual(await updateDataset(dataset), { updated: true, identifier: '2026-10-02T02:00:00Z' });
        assert.deepEqual(requested, [SNAPSHOT_URL]);
        assert.deepEqual(reloads, ['auto update']);
        const aspas = readAspaIndex(path.join(dataset.dir, ASPA_FILE));
        assert.equal(aspas.size, 3000);
        assert.deepEqual(aspas.get(4200000000), [64500, 64501]);

        // Same data time again → nothing published.
        assert.deepEqual(await updateDataset(dataset), { updated: false, reason: 'not-modified' });
    });

    it('refuses a truncated snapshot, a malformed one and an upstream error', async () => {
        const { dataset, reloads } = tempRow('aspa');
        stubFetch({ [SNAPSHOT_URL]: [200, snapshot(2999)] });
        await assert.rejects(updateDataset(dataset), /only 2999 networks/);
        stubFetch({ [SNAPSHOT_URL]: [200, '{"success":true,"result":{}}'] });
        await assert.rejects(updateDataset(dataset), /malformed ASPA snapshot/);
        stubFetch({ [SNAPSHOT_URL]: [503, 'busy'] });
        await assert.rejects(updateDataset(dataset), /responded 503/);
        assert.deepEqual(fs.readdirSync(dataset.dir), []);
        assert.deepEqual(reloads, []);
    });
});

describe('CAIDA rows', () => {
    it('a decompressing row downloads, decompresses and publishes the text snapshot', async () => {
        const text = '# as2org fixture\n1|20260101|Example|US|ARIN\n';
        stubFetch({ 'https://example.invalid/latest.txt.gz': [200, zlib.gzipSync(text)] });
        const { dataset, reloads } = tempRow('as2org', {
            findRemote: async () => ({ url: 'https://example.invalid/latest.txt.gz', identifier: 'v1' }),
            validate: async () => {},
        });
        assert.deepEqual(await updateDataset(dataset), { updated: true, identifier: 'v1' });
        assert.equal(fs.readFileSync(path.join(dataset.dir, dataset.files[0]), 'utf8'), text);
        assert.deepEqual(reloads, ['auto update']);
    });

    it('read the pre-engine CAIDA state, so an upgrade does not re-download', async () => {
        const requested = stubFetch({});
        const { dataset } = tempRow('as-rel', {
            findRemote: async () => ({ url: 'https://example.invalid/x.bz2', identifier: '20260901.as-rel2.txt.bz2' }),
        });
        fs.writeFileSync(path.join(dataset.dir, dataset.files[0]), 'snapshot');
        fs.writeFileSync(path.join(dataset.dir, '.caida-update-state.json'),
            JSON.stringify({ identifier: '20260901.as-rel2.txt.bz2', updatedAt: '2026-09-06T00:32:40.420Z' }));
        assert.deepEqual(await updateDataset(dataset), { updated: false, reason: 'not-modified' });
        assert.deepEqual(requested, []);
    });

    it('ask their readers whether a usable snapshot loaded (a hand-named *.txt counts, a corrupt one doesn\'t)', () => {
        assert.equal(row('as2org').isLoaded, isAsOrgLoaded);
        assert.equal(row('as-rel').isLoaded, isAsRelLoaded);
    });

    it('keep the pre-engine CAIDA_AUTO_UPDATE as their legacy schedule flag', () => {
        for (const id of ['as2org', 'as-rel', 'peeringdb']) {
            assert.equal(row(id).legacyAutoUpdateEnv, 'CAIDA_AUTO_UPDATE', id);
        }
    });
});

describe('maxmind row', () => {
    // A tar.gz holding `<dated dir>/<file>`, as MaxMind ships it.
    const archiveOf = async (file, body) => {
        const dir = fs.mkdtempSync(path.join(root, 'mm-src-'));
        fs.mkdirSync(path.join(dir, 'GeoLite2_20261003'));
        fs.writeFileSync(path.join(dir, 'GeoLite2_20261003', file), body);
        const out = path.join(dir, 'archive.tar.gz');
        await tar.c({ gzip: true, cwd: dir, file: out }, ['GeoLite2_20261003']);
        return fs.readFileSync(out);
    };

    // Answers HEAD with each edition's Last-Modified, GET with its archive;
    // records the requests.
    const stubMaxMind = (archives, lastModified = { City: 'Fri, 02 Oct 2026 16:46:10 GMT', ASN: 'Sun, 04 Oct 2026 08:30:32 GMT' }) => {
        const requested = [];
        globalThis.fetch = async (url, init = {}) => {
            const edition = String(url).includes('GeoLite2-City') ? 'City' : 'ASN';
            requested.push(`${init.method || 'GET'} ${edition} ${init.headers?.Authorization ? 'auth' : 'anon'}`);
            if (init.method === 'HEAD') return new Response(null, { headers: { 'last-modified': lastModified[edition] } });
            return new Response(archives[edition]);
        };
        return requested;
    };

    it('is gated on both credentials', () => {
        delete process.env.MAXMIND_ACCOUNT_ID;
        process.env.MAXMIND_LICENSE_KEY = 'key';
        assert.equal(hasMaxMindCredentials(), false);
        assert.equal(isRowEnabled(row('maxmind')), false);
        process.env.MAXMIND_ACCOUNT_ID = 'id';
        assert.equal(isRowEnabled(row('maxmind')), true);
    });

    it('downloads both editions with auth, extracts and publishes them together', async () => {
        process.env.MAXMIND_ACCOUNT_ID = 'id';
        process.env.MAXMIND_LICENSE_KEY = 'key';
        const requested = stubMaxMind({
            City: await archiveOf('GeoLite2-City.mmdb', 'city-db'),
            ASN: await archiveOf('GeoLite2-ASN.mmdb', 'asn-db'),
        });
        const { dataset, reloads } = tempRow('maxmind', { validate: async () => {} }); // real mmdb check needs real files
        const result = await updateDataset(dataset);
        assert.equal(result.identifier, joinedIdentifier(['Fri, 02 Oct 2026 16:46:10 GMT', 'Sun, 04 Oct 2026 08:30:32 GMT']));
        assert.equal(fs.readFileSync(path.join(dataset.dir, 'GeoLite2-City.mmdb'), 'utf8'), 'city-db');
        assert.equal(fs.readFileSync(path.join(dataset.dir, 'GeoLite2-ASN.mmdb'), 'utf8'), 'asn-db');
        assert.deepEqual(reloads, ['auto update']);
        assert.ok(requested.every((entry) => entry.endsWith('auth')), 'every request authenticated');
    });

    it('reads the pre-engine MaxMind state, so an upgrade does not re-download', async () => {
        process.env.MAXMIND_ACCOUNT_ID = 'id';
        process.env.MAXMIND_LICENSE_KEY = 'key';
        const requested = stubMaxMind({});
        const { dataset } = tempRow('maxmind');
        for (const file of dataset.files) fs.writeFileSync(path.join(dataset.dir, file), 'db');
        fs.writeFileSync(path.join(dataset.dir, '.maxmind-update-state.json'), JSON.stringify({
            'GeoLite2-City': { lastModified: 'Fri, 02 Oct 2026 16:46:10 GMT', updatedAt: '2026-10-03T03:55:12.165Z' },
            'GeoLite2-ASN': { lastModified: 'Sun, 04 Oct 2026 08:30:32 GMT', updatedAt: '2026-10-04T16:27:03.986Z' },
        }));
        assert.deepEqual(await updateDataset(dataset), { updated: false, reason: 'not-modified' });
        assert.deepEqual(requested, ['HEAD City auth', 'HEAD ASN auth'], 'only the version checks');
    });

    it('names no version when an edition omits Last-Modified (always fetched)', () => {
        assert.equal(joinedIdentifier(['Fri, 02 Oct 2026 16:46:10 GMT', null]), null);
        assert.equal(joinedIdentifier(['a', 'b']), 'a | b');
    });

    it('keeps MAXMIND_AUTO_UPDATE as its legacy schedule flag', () => {
        assert.equal(row('maxmind').legacyAutoUpdateEnv, 'MAXMIND_AUTO_UPDATE');
    });
});

describe('oui row', () => {
    const csvOf = (registry) => `Registry,Assignment,Organization Name,Organization Address\n${registry},ABCDEF0,Vendor,City US 1\n`;

    // HEAD answers each file's Last-Modified, GET its CSV; records the requests.
    const stubIeee = () => {
        const requested = [];
        globalThis.fetch = async (url, init = {}) => {
            const spec = OUI_REGISTRIES.find((entry) => entry.url === String(url));
            requested.push(`${init.method || 'GET'} ${spec.file}${init.headers?.Range ? ' ranged' : ''}`);
            if (init.method === 'HEAD') return new Response(null, { headers: { 'last-modified': `day of ${spec.file}` } });
            return new Response(csvOf(spec.registry));
        };
        return requested;
    };

    it('is never gated: MAC Lookup needs no key', () => {
        assert.equal(row('oui').enabled, undefined);
        assert.equal(isRowEnabled(row('oui')), true);
    });

    it('downloads the five registries with plain GETs and publishes them together', async () => {
        const requested = stubIeee();
        const { dataset, reloads } = tempRow('oui', { validate: async () => {} }); // the real floors are tested below
        const result = await updateDataset(dataset);
        assert.equal(result.identifier, joinedIdentifier(OUI_REGISTRIES.map(({ file }) => `day of ${file}`)));
        assert.deepEqual(fs.readdirSync(dataset.dir).sort(), ['.dataset-state.json', 'cid.csv', 'iab.csv', 'mam.csv', 'oui.csv', 'oui36.csv']);
        assert.equal(fs.readFileSync(path.join(dataset.dir, 'mam.csv'), 'utf8'), csvOf('MA-M'));
        assert.deepEqual(reloads, ['auto update']);
        assert.deepEqual(requested.filter((entry) => entry.startsWith('GET')).sort(),
            OUI_REGISTRIES.map(({ file }) => `GET ${file}`).sort(), 'one unranged GET per file');

        // Same Last-Modifieds again → only the version checks.
        requested.length = 0;
        assert.deepEqual(await updateDataset(dataset), { updated: false, reason: 'not-modified' });
        assert.ok(requested.every((entry) => entry.startsWith('HEAD')));
    });

    it('refuses to publish registries below their row floors', async () => {
        stubIeee();
        const { dataset, reloads } = tempRow('oui');
        await assert.rejects(updateDataset(dataset), /MA-L has only 0 assignments/);
        assert.deepEqual(fs.readdirSync(dataset.dir), []);
        assert.deepEqual(reloads, []);
    });
});
