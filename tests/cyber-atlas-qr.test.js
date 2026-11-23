// Unit tests for the lightweight `uqr`-backed QR helper and pure poster
// share-target / theme helpers.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ATLAS_CLANS, withAlpha } from '../frontend/data/cyber-atlas.js';
import { renderQrSvg } from '../frontend/utils/features/cyber-atlas/qr-code.js';
import {
    POSTER_INK,
    POSTER_PAPER,
    posterPreviewScale,
    resolveShareTarget,
    resolvePosterStyle,
} from '../frontend/utils/features/cyber-atlas/poster.js';

const viewBoxSize = (svg) => Number(svg.match(/viewBox="0 0 (\d+) /)?.[1]);

describe('cyber-atlas qr-code (uqr wrapper)', () => {
    it('encodes both short and very long deployment URLs cleanly', () => {
        const shortQr = renderQrSvg('https://a.io/tools/cyberatlas', { quietZone: 3 });
        const longUrl = `https://network-toolbox.internal.enterprise.example.org/tools/cyberatlas?ref=${'x'.repeat(120)}`;
        const longQr = renderQrSvg(longUrl, { quietZone: 3 });

        // Module grid + 2 × quiet zone; version 1 is 21 modules.
        assert.ok(viewBoxSize(shortQr) >= 21 + 6);
        assert.ok(viewBoxSize(longQr) > viewBoxSize(shortQr));
    });

    it('renders explicit inline-fill SVG markup ready for html-to-image serialization', () => {
        const svg = renderQrSvg('https://toolbox.example.com/tools/cyberatlas', {
            size: 96,
            quietZone: 3,
            darkColor: '#0f172a',
            lightColor: '#ffffff',
        });

        assert.ok(svg.startsWith('<svg '));
        assert.ok(svg.endsWith('</svg>'));
        assert.ok(svg.includes('xmlns="http://www.w3.org/2000/svg"'));
        assert.ok(svg.includes('width="96" height="96"'));
        assert.ok(svg.includes('fill="#ffffff"'));
        assert.ok(svg.includes('fill="#0f172a"'));

        const defaults = renderQrSvg('https://toolbox.example.com/tools/cyberatlas');
        assert.ok(defaults.includes(`fill="${POSTER_PAPER}"`));
        assert.ok(defaults.includes(`fill="${POSTER_INK}"`));
    });
});

describe('cyber-atlas poster helpers', () => {
    it('resolves HTTP/HTTPS location objects into a neutral shareUrl and falls back to localhost when envSiteUrl is unset', () => {
        const prod = resolveShareTarget({
            protocol: 'https:',
            host: 'toolbox.example.org:8443',
            origin: 'https://toolbox.example.org:8443',
        }, undefined, '');
        assert.deepEqual(prod, {
            shareUrl: 'https://toolbox.example.org:8443/tools/cyberatlas',
            siteUrl: '',
        });

        const fallback = resolveShareTarget({ protocol: 'file:', host: '', origin: 'null' }, undefined, undefined);
        assert.deepEqual(fallback, {
            shareUrl: 'https://localhost/tools/cyberatlas',
            siteUrl: '',
        });
    });

    it('prefers a valid envSiteUrl origin (stripping trailing slashes) and returns siteUrl for poster display', () => {
        const loc = {
            protocol: 'http:',
            host: 'localhost:18966',
            origin: 'http://localhost:18966',
        };

        const withSlash = resolveShareTarget(loc, 'cyberatlas', '  https://site.example.org///  ');
        assert.deepEqual(withSlash, {
            shareUrl: 'https://site.example.org/tools/cyberatlas',
            siteUrl: 'https://site.example.org',
        });

        const withoutSlash = resolveShareTarget(loc, 'cyberatlas', 'https://atlas.example.net');
        assert.deepEqual(withoutSlash, {
            shareUrl: 'https://atlas.example.net/tools/cyberatlas',
            siteUrl: 'https://atlas.example.net',
        });

        const nonOriginEnv = resolveShareTarget(loc, 'cyberatlas', 'site.example.org/custom/');
        assert.deepEqual(nonOriginEnv, {
            shareUrl: 'http://localhost:18966/tools/cyberatlas',
            siteUrl: 'site.example.org/custom',
        });
    });

    it('produces distinct dark and light poster styles for all 4 clans', () => {
        for (const clan of ['RS', 'RO', 'NS', 'NO']) {
            const dark = resolvePosterStyle(clan, 'dark');
            const light = resolvePosterStyle(clan, 'light');
            assert.equal(dark.isDark, true);
            assert.equal(light.isDark, false);
            assert.notEqual(dark.textPrimary, light.textPrimary);
            assert.notEqual(dark.background, light.background);
        }
    });

    it('derives poster alphas from the clan primary and its fixed ink / paper pair', () => {
        for (const [clan, { palette }] of Object.entries(ATLAS_CLANS)) {
            const dark = resolvePosterStyle(clan, 'dark');
            const light = resolvePosterStyle(clan, 'light');
            assert.ok(dark.background.startsWith(`radial-gradient(circle at 50% 18%, ${withAlpha(palette.primary, 0.22)},`));
            assert.ok(light.background.startsWith(`radial-gradient(circle at 50% 18%, ${withAlpha(palette.primary, 0.118)},`));
            assert.equal(dark.frameBorder, withAlpha(palette.primary, 0.333));
            assert.equal(light.frameBorder, withAlpha(palette.primary, 0.25));
            assert.equal(dark.pillBg, palette.softBg);
            assert.equal(light.pillBg, palette.light);
            assert.equal(dark.pillBorder, palette.softBorder);
            assert.equal(light.textPrimary, POSTER_INK);
            assert.equal(dark.dotRing, POSTER_INK);
            assert.equal(light.dotRing, POSTER_PAPER);
        }
        assert.equal(resolvePosterStyle('XX').primary, ATLAS_CLANS.RS.palette.primary);
    });
});

describe('cyber-atlas poster preview scale', () => {
    it('stays at 1 when the poster fits or a size is unknown', () => {
        assert.equal(posterPreviewScale(384, 384), 1);
        assert.equal(posterPreviewScale(720, 384), 1);
        assert.equal(posterPreviewScale(0, 356), 1);
        assert.equal(posterPreviewScale(295, 0), 1);
        assert.equal(posterPreviewScale(undefined, 356), 1);
    });

    it('scales a wider poster down, rounding down so it never overflows', () => {
        const scale = posterPreviewScale(295, 356);
        assert.equal(scale, 0.828);
        assert.ok(356 * scale <= 295);
    });
});
