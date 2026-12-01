// Unit tests for the 16 bespoke Cyber Archetype Atlas 4:5 transparent
// WebP character assets (`public/cyber-atlas/*.webp`), URL
// resolution helpers, RIFF/VP8X alpha transparency headers, and clan palettes.

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { describe, it } from 'node:test';
import {
    ATLAS_CLANS,
    CYBER_ARCHETYPES,
    clanOf,
    findArchetype,
} from '../frontend/data/cyber-atlas.js';
import { contrastRatio } from '../frontend/utils/features/cyber-atlas/color-contrast.js';
import {
    ENSEMBLE_TIERS_DESKTOP,
    ENSEMBLE_TIERS_MOBILE,
    TOTEM_ASPECT,
    TOTEM_HEIGHT,
    TOTEM_WIDTH,
    matchesCollectedLetters,
    archetypeTotemSrc,
} from '../frontend/utils/features/cyber-atlas/totems.js';

const PUBLIC_DIR = new URL('../public/', import.meta.url);

// Parse RIFF WEBP VP8X header to verify canvas dimensions and alpha channel.
const inspectWebpHeader = (buf, label) => {
    assert.ok(buf.length > 1024, `${label}: expected non-trivial WebP payload`);
    assert.equal(buf.toString('ascii', 0, 4), 'RIFF', `${label}: missing RIFF signature`);
    assert.equal(buf.toString('ascii', 8, 12), 'WEBP', `${label}: missing WEBP signature`);
    assert.equal(buf.toString('ascii', 12, 16), 'VP8X', `${label}: expected VP8X extended WebP header`);

    const flags = buf[20];
    const hasAlpha = (flags & 0x10) !== 0;
    assert.equal(hasAlpha, true, `${label}: VP8X alpha flag must be enabled for transparent background`);

    const width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
    const height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
    assert.equal(width, TOTEM_WIDTH, `${label}: expected width ${TOTEM_WIDTH}`);
    assert.equal(height, TOTEM_HEIGHT, `${label}: expected height ${TOTEM_HEIGHT}`);
    assert.ok(buf.includes(Buffer.from('ALPH')), `${label}: expected ALPH transparency chunk`);
};

describe('cyber-atlas transparent WebP character illustrations', () => {
    it('ships 800x1000 alpha-transparent WebP assets for all 16 archetypes', () => {
        assert.equal(TOTEM_WIDTH, 800);
        assert.equal(TOTEM_HEIGHT, 1000);
        assert.equal(TOTEM_ASPECT, 0.8);
        assert.equal(CYBER_ARCHETYPES.length, 16);

        const hashes = new Set();

        for (const archetype of CYBER_ARCHETYPES) {
            const src = archetypeTotemSrc(archetype.code);
            assert.equal(src, `/cyber-atlas/${archetype.code.toLowerCase()}.webp`);

            const fileUrl = new URL(`.${src}`, PUBLIC_DIR);
            assert.equal(fs.existsSync(fileUrl), true, `missing asset ${src}`);

            const buf = fs.readFileSync(fileUrl);
            inspectWebpHeader(buf, archetype.code);
            hashes.add(createHash('sha256').update(buf).digest('hex'));
        }

        assert.equal(hashes.size, 16, 'all 16 archetypes must be distinct WebP files');
    });

    it('normalizes lowercase, padded, and unknown codes safely', () => {
        assert.equal(archetypeTotemSrc(' nolv '), '/cyber-atlas/nolv.webp');
        assert.equal(archetypeTotemSrc(['roht', 'NOLV']), '/cyber-atlas/roht.webp');

        for (const badCode of ['XXXX', '', null, undefined, 42]) {
            assert.equal(archetypeTotemSrc(badCode), '/cyber-atlas/rsht.webp');
        }
    });

    it('arranges all 16 distinct archetypes in desktop (5+6+5) and mobile (4x4) ensembles and narrows candidates', () => {
        const expected = CYBER_ARCHETYPES.map((s) => s.code).sort();
        assert.deepEqual(ENSEMBLE_TIERS_DESKTOP.map((t) => t.length), [5, 6, 5]);
        assert.deepEqual(ENSEMBLE_TIERS_DESKTOP.flat().slice().sort(), expected);
        assert.deepEqual(ENSEMBLE_TIERS_MOBILE.map((t) => t.length), [4, 4, 4, 4]);
        assert.deepEqual(ENSEMBLE_TIERS_MOBILE.flat().slice().sort(), expected);

        const countMatching = (slots) => CYBER_ARCHETYPES.filter((s) => matchesCollectedLetters(s.code, slots)).length;
        assert.equal(countMatching([]), 16);
        assert.equal(countMatching([{ letter: 'R', unlocked: true }, { letter: '?', unlocked: false }]), 8);
        assert.equal(countMatching([{ letter: 'R', unlocked: true }, { letter: 'S', unlocked: true }]), 4);
        assert.equal(countMatching([
            { letter: 'R', unlocked: true },
            { letter: 'S', unlocked: true },
            { letter: 'H', unlocked: true },
        ]), 2);
        assert.equal(countMatching([
            { letter: 'R', unlocked: true },
            { letter: 'S', unlocked: true },
            { letter: 'H', unlocked: true },
            { letter: 'T', unlocked: true },
        ]), 1);
    });
});

describe('cyber-atlas clan palette helpers', () => {
    it('clanOf returns the clan record, falling back to RS', () => {
        for (const id of Object.keys(ATLAS_CLANS)) assert.equal(clanOf(id), ATLAS_CLANS[id]);
        for (const bad of ['XX', '', null, undefined, 42, 'toString']) assert.equal(clanOf(bad), ATLAS_CLANS.RS);
    });

    it('findArchetype trims, uppercases, takes an array\'s first entry and returns undefined otherwise', () => {
        assert.equal(findArchetype('NOLV').code, 'NOLV');
        assert.equal(findArchetype('  nolv ').code, 'NOLV');
        assert.equal(findArchetype(['rsht', 'NOLV']).code, 'RSHT');
        for (const bad of ['XXXX', '', '  ', null, undefined, 42, [], [42], {}]) {
            assert.equal(findArchetype(bad), undefined, String(bad));
        }
    });

    it('keeps the palette keys and derives softBg / softBorder from primary', () => {
        for (const [id, clan] of Object.entries(ATLAS_CLANS)) {
            const { palette } = clan;
            assert.deepEqual(
                Object.keys(palette).sort(),
                ['deep', 'light', 'primary', 'secondary', 'softBg', 'softBorder'],
                id,
            );
            const [r, g, b] = [1, 3, 5].map((i) => parseInt(palette.primary.slice(i, i + 2), 16));
            assert.equal(palette.softBg, `rgba(${r}, ${g}, ${b}, 0.12)`);
            assert.equal(palette.softBorder, `rgba(${r}, ${g}, ${b}, 0.3)`);
        }
    });

    it('computes WCAG contrast ratios', () => {
        assert.equal(contrastRatio('#000000', '#ffffff'), 21);
        assert.equal(contrastRatio('#ffffff', '#000000'), 21);
        assert.equal(contrastRatio('#777777', '#777777'), 1);
        assert.equal(Math.round(contrastRatio('#f59e0b', '#ffffff') * 100) / 100, 2.15);
    });
});
