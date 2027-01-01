// Tests for server/datasets/aspa-db.js — distilling Radar's ASPA snapshot,
// reading the index file, the lookups and the boot readiness probe. The
// loader tests stub fs for the index path only.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, describe, it, mock } from 'node:test';

import {
    ASPA_DB_DIR, ASPA_FILE, buildAspaIndex, reloadAspaDatabase, isAspaLoaded, isAspaReady, declaredProvidersOf,
} from '../server/datasets/aspa-db.js';

const payload = (aspaObjects, meta = { dataTime: '2026-10-02T02:00:00Z' }) => ({ result: { aspaObjects, meta } });

describe('buildAspaIndex', () => {
    it('keeps customer → sorted providers and the data time', () => {
        assert.deepEqual(buildAspaIndex(payload([{ customerAsn: 64500, providers: [64520, 64510] }])), {
            v: 1, date: '2026-10-02T02:00:00Z', aspas: { 64500: [64510, 64520] },
        });
        assert.equal(buildAspaIndex({ result: { aspaObjects: [] } }).date, null);
    });

    it('drops AS0: alone it means no providers', () => {
        const { aspas } = buildAspaIndex(payload([
            { customerAsn: 64500, providers: [0] }, { customerAsn: 64501, providers: [0, 64510] },
        ]));
        assert.deepEqual(aspas, { 64500: [], 64501: [64510] });
    });

    it('merges several records of one customer', () => {
        const { aspas } = buildAspaIndex(payload([
            { customerAsn: 64500, providers: [64520, 64510] }, { customerAsn: 64500, providers: [64510, 64505] },
        ]));
        assert.deepEqual(aspas, { 64500: [64505, 64510, 64520] });
    });

    it('throws on another shape', () => {
        for (const bad of [null, {}, { result: {} }]) assert.throws(() => buildAspaIndex(bad), /malformed ASPA snapshot/);
        assert.throws(() => buildAspaIndex(payload([{ customerAsn: 64500 }])), /malformed ASPA record/);
        assert.throws(() => buildAspaIndex(payload([{ customerAsn: 'x', providers: [] }])), /malformed ASPA record/);
    });
});

describe('load + lookup', () => {
    const INDEX_PATH = path.join(ASPA_DB_DIR, ASPA_FILE);
    const real = { existsSync: fs.existsSync, readFileSync: fs.readFileSync };
    const serve = (content) => {
        mock.restoreAll();
        mock.method(fs, 'existsSync', (p, ...rest) => (p === INDEX_PATH ? content !== null : real.existsSync(p, ...rest)));
        mock.method(fs, 'readFileSync', (p, ...rest) => (p === INDEX_PATH ? content : real.readFileSync(p, ...rest)));
        reloadAspaDatabase('test');
    };
    after(() => {
        mock.restoreAll();
        reloadAspaDatabase('test cleanup');
    });

    it('without an index file nothing is loaded and lookups are undefined', () => {
        serve(null);
        assert.equal(isAspaLoaded(), false);
        assert.equal(declaredProvidersOf(64500), undefined);
    });

    it('tells providers, a declared none and no record apart', () => {
        serve(JSON.stringify({ v: 1, date: null, aspas: { 64500: [64510], 64501: [] } }));
        assert.equal(isAspaLoaded(), true);
        assert.deepEqual(declaredProvidersOf('64500'), [64510]);
        assert.deepEqual(declaredProvidersOf(64501), []);
        assert.equal(declaredProvidersOf(64502), null);
    });

    it('a corrupt or other-version file keeps the previous index', () => {
        for (const content of ['{"v":1,"aspas":', '{"v":2,"aspas":{}}']) {
            serve(content);
            assert.deepEqual(declaredProvidersOf(64500), [64510]);
        }
    });
});

describe('isAspaReady', () => {
    it('is unready only where a configured index is not loaded', () => {
        const probe = (configured, loaded) => isAspaReady({ configured: () => configured, loaded: () => loaded });
        assert.equal(probe(true, false), false);
        assert.equal(probe(true, true), true);
        assert.equal(probe(false, false), true);
    });
});
