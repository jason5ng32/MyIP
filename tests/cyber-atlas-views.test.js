// Unit tests for the pure helpers behind the Cyber Archetype views: the shared
// archetype copy, spectrum bar geometry, the `--clan` / `--poster-*` custom
// property sets, the locale format keys, and the composable's code
// normalisation, detail query and single-flight runner.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';
import { ATLAS_CLANS, CYBER_ARCHETYPES } from '../frontend/data/cyber-atlas.js';
import { archetypeCopy } from '../frontend/utils/features/cyber-atlas/archetype-copy.js';
import { SPECTRUM_MIN_FILL, spectrumGeometry } from '../frontend/utils/features/cyber-atlas/spectrum.js';
import { POSTER_VAR_NAMES, clanCssVars, posterCssVars } from '../frontend/utils/features/cyber-atlas/css-vars.js';
import { contrastRatio } from '../frontend/utils/features/cyber-atlas/color-contrast.js';
import { resolvePosterStyle } from '../frontend/utils/features/cyber-atlas/poster.js';
import { detailQueryFor, normalizeArchetypeCode, singleFlight } from '../frontend/composables/use-cyber-atlas.js';

// Echoes the key plus its params, so each assertion names the key it expects.
const fakeT = (key, params) => (params ? `${key}|${JSON.stringify(params)}` : key);

describe('cyber-atlas archetypeCopy', () => {
    it('builds every string from the archetype keys in one place', () => {
        const copy = archetypeCopy({ code: 'NOLV', clan: 'NO' }, fakeT);
        assert.equal(copy.code, 'NOLV');
        assert.equal(copy.name, 'cyberatlas.archetypes.NOLV.name');
        assert.equal(copy.label, 'NOLV cyberatlas.archetypes.NOLV.name');
        assert.equal(copy.quote, 'cyberatlas.archetypes.NOLV.quote');
        assert.equal(copy.quoted, 'cyberatlas.format.quoted|{"quote":"cyberatlas.archetypes.NOLV.quote"}');
        assert.equal(copy.portrait, 'cyberatlas.archetypes.NOLV.portrait');
        assert.deepEqual(copy.traits, [1, 2, 3].map((n) => `cyberatlas.archetypes.NOLV.trait${n}`));
        assert.equal(copy.clanName, 'cyberatlas.clans.NO.name');
        assert.equal(copy.palette, ATLAS_CLANS.NO.palette);
    });

    it('accepts the registry archetype and an evaluation alike', () => {
        for (const archetype of CYBER_ARCHETYPES) {
            assert.equal(archetypeCopy(archetype, fakeT).clanName, `cyberatlas.clans.${archetype.clan}.name`);
        }
    });

    it('falls back to the RS palette for an unknown clan', () => {
        const copy = archetypeCopy({ code: 'RSHT', clan: 'XX' }, fakeT);
        assert.equal(copy.palette, ATLAS_CLANS.RS.palette);
        assert.equal(copy.clanName, 'cyberatlas.clans.RS.name');
    });

    it('returns empty copy without calling t when there is no archetype', () => {
        const never = () => assert.fail('t must not run');
        for (const input of [null, undefined, {}, { code: '' }]) {
            const copy = archetypeCopy(input, never);
            assert.equal(copy.name, '');
            assert.equal(copy.quoted, '');
            assert.deepEqual(copy.traits, []);
            assert.equal(copy.palette, ATLAS_CLANS.RS.palette);
        }
    });
});

describe('cyber-atlas spectrumGeometry', () => {
    it('grows a high pole from the centre to the right', () => {
        assert.deepEqual(spectrumGeometry({ score: 84, isHigh: true }), { left: 50, width: 34, angle: 90 });
        assert.deepEqual(spectrumGeometry({ score: 100, isHigh: true }), { left: 50, width: 50, angle: 90 });
    });

    it('grows a low pole from the centre to the left', () => {
        assert.deepEqual(spectrumGeometry({ score: 37, isHigh: false }), { left: 37, width: 13, angle: 270 });
        assert.deepEqual(spectrumGeometry({ score: 0, isHigh: false }), { left: 0, width: 50, angle: 270 });
    });

    it('never draws a fill thinner than the minimum sliver', () => {
        assert.deepEqual(spectrumGeometry({ score: 50, isHigh: true }), { left: 50, width: SPECTRUM_MIN_FILL, angle: 90 });
        assert.deepEqual(spectrumGeometry({ score: 49, isHigh: false }), { left: 46, width: SPECTRUM_MIN_FILL, angle: 270 });
    });
});

describe('cyber-atlas css vars', () => {
    it('binds the clan primary', () => {
        for (const clan of Object.values(ATLAS_CLANS)) {
            assert.deepEqual(clanCssVars(clan.palette), { '--clan': clan.palette.primary });
        }
    });

    it('keeps the poster code wordmark readable as display text on both surfaces', () => {
        for (const clan of Object.values(ATLAS_CLANS)) {
            const dark = resolvePosterStyle(clan.id, 'dark');
            const light = resolvePosterStyle(clan.id, 'light');
            assert.equal(dark.codeText, clan.palette.secondary, clan.id);
            assert.ok(contrastRatio(dark.codeText, '#0f172a') >= 3, `${clan.id} dark`);
            assert.match(light.codeText, /^#[0-9a-f]{6}$/);
            assert.ok(contrastRatio(light.codeText, '#f3f6fb') >= 3, `${clan.id} light`);
        }
    });

    it('maps every poster colour to a concrete --poster-* value', () => {
        for (const theme of ['dark', 'light']) {
            const style = resolvePosterStyle('RO', theme);
            const vars = posterCssVars(style);
            assert.deepEqual(Object.keys(vars), [...POSTER_VAR_NAMES]);
            for (const value of Object.values(vars)) {
                assert.equal(typeof value, 'string');
                assert.match(value, /^(#[0-9a-f]{6}|rgba\()/i);
            }
            assert.equal(vars['--poster-accent'], style.accent);
            assert.equal(vars['--poster-dot-ring'], style.dotRing);
        }
    });
});

describe('cyber-atlas locale format keys', () => {
    const packsDir = new URL('../frontend/locales/cyber-atlas/', import.meta.url);
    const packs = fs.readdirSync(packsDir).filter((name) => name.endsWith('.json'));

    for (const name of packs) {
        it(`${name} wraps {quote}, places {pct} and names the pager buttons`, () => {
            const { cyberatlas } = JSON.parse(fs.readFileSync(new URL(name, packsDir), 'utf8'));
            const { quoted, percent } = cyberatlas.format;
            assert.match(quoted, /^\S+ ?\{quote\} ?\S+$/u);
            assert.match(percent, /^\{pct\} ?%$/u);
            assert.ok(cyberatlas.atlasDialog.prevArchetype);
            assert.ok(cyberatlas.atlasDialog.nextArchetype);
        });
    }
});

describe('cyber-atlas normalizeArchetypeCode', () => {
    it('trims, uppercases and takes the first entry of a repeated query', () => {
        assert.equal(normalizeArchetypeCode(' nolv '), 'NOLV');
        assert.equal(normalizeArchetypeCode(['rsht', 'NOLV']), 'RSHT');
    });

    it('answers "" for anything that is not an archetype code', () => {
        for (const raw of [undefined, null, '', 'XXXX', 42, [], [null], {}]) {
            assert.equal(normalizeArchetypeCode(raw), '');
        }
    });
});

describe('cyber-atlas detailQueryFor', () => {
    const atlasRoute = (query = {}) => ({ name: 'tool', params: { slug: 'cyberatlas' }, query });

    it('opens a code into `q`, keeping the other keys', () => {
        assert.deepEqual(detailQueryFor(atlasRoute({ hl: 'en' }), 'NOLV'), { hl: 'en', q: 'NOLV' });
        assert.deepEqual(detailQueryFor(atlasRoute({ q: 'RSHT' }), 'NOLV'), { q: 'NOLV' });
    });

    it('writes nothing when `q` already shows the code', () => {
        assert.equal(detailQueryFor(atlasRoute({ q: 'NOLV' }), 'NOLV'), null);
        assert.equal(detailQueryFor(atlasRoute({ q: 'nolv' }), 'NOLV'), null);
    });

    it('closes by dropping `q` only, and writes nothing without one', () => {
        assert.deepEqual(detailQueryFor(atlasRoute({ q: 'NOLV', hl: 'en' }), ''), { hl: 'en' });
        assert.equal(detailQueryFor(atlasRoute({ hl: 'en' }), ''), null);
    });

    it('never writes once the route belongs to another page', () => {
        const blocklist = { name: 'tool', params: { slug: 'blocklist' }, query: { q: '8.8.8.8' } };
        assert.equal(detailQueryFor(blocklist, ''), null, 'a closing dialog keeps the next page\'s `q`');
        assert.equal(detailQueryFor(blocklist, 'NOLV'), null);
        assert.equal(detailQueryFor({ name: 'home', params: {}, query: { q: 'x' } }, ''), null);
        assert.equal(detailQueryFor(undefined, ''), null);
    });
});

describe('cyber-atlas singleFlight', () => {
    const deferred = () => {
        let resolve;
        let reject;
        const promise = new Promise((res, rej) => {
            resolve = res;
            reject = rej;
        });
        return { promise, resolve, reject };
    };

    it('shares one pending run between callers', async () => {
        let runs = 0;
        const gate = deferred();
        const ensure = singleFlight({ cached: () => null, run: () => { runs += 1; return gate.promise; } });
        const a = ensure();
        const b = ensure();
        gate.resolve('x');
        assert.deepEqual(await Promise.all([a, b]), ['x', 'x']);
        assert.equal(runs, 1);
    });

    it('answers from the cache once the run stored a final result', async () => {
        let value = null;
        let runs = 0;
        const ensure = singleFlight({
            cached: () => (value ? { value } : null),
            run: async () => { runs += 1; value = 'done'; return value; },
        });
        assert.equal(await ensure(), 'done');
        assert.equal(await ensure(), 'done');
        assert.equal(runs, 1);
    });

    it('runs again after a run that stored nothing', async () => {
        let runs = 0;
        const ensure = singleFlight({ cached: () => null, run: async () => { runs += 1; return null; } });
        await ensure();
        await ensure();
        assert.equal(runs, 2);
    });

    it('passes a rejection through and clears the pending run', async () => {
        let runs = 0;
        const ensure = singleFlight({
            cached: () => null,
            run: async () => { runs += 1; throw new Error('boom'); },
        });
        await assert.rejects(ensure(), /boom/);
        await assert.rejects(ensure(), /boom/);
        assert.equal(runs, 2);
    });
});
