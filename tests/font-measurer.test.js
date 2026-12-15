// Tests for the canvas font measurer (frontend/utils/font-measurer.js) over a
// fake document whose canvas reports metrics from a font → width table.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
    FONT_MEASURE_SIZE,
    GENERIC_BASE_FONTS,
    isFontInstalled,
    makeFontMeasurer,
    measureFontBaselines,
} from '../frontend/utils/font-measurer.js';

// Width = the first listed family the "machine" has, else the generic one.
const fakeDoc = (installed = {}, { withBounds = true, calls = [] } = {}) => ({
    createElement: (tag) => {
        assert.equal(tag, 'canvas');
        const context = {
            font: '',
            measureText: (sample) => {
                calls.push(context.font);
                const stack = context.font.replace(/^\d+px /, '').split(',').map((f) => f.trim().replace(/"/g, ''));
                const hit = stack.find((family) => family in installed);
                const base = stack[stack.length - 1];
                const width = (hit ? installed[hit] : GENERIC_BASE_FONTS.indexOf(base) + 1) * sample.length;
                return withBounds
                    ? { width, actualBoundingBoxAscent: 50, actualBoundingBoxDescent: 10 }
                    : { width };
            },
        };
        return { getContext: (kind) => (kind === '2d' ? context : null) };
    },
});

describe('makeFontMeasurer', () => {
    it('returns null without a document or a 2D context', () => {
        assert.equal(makeFontMeasurer({ doc: undefined }), null);
        assert.equal(makeFontMeasurer(), null, 'Node has no document');
        assert.equal(makeFontMeasurer({ doc: { createElement: () => ({ getContext: () => null }) } }), null);
    });

    it('signs width|ascent|descent at 72px, width-only engines with zeros', () => {
        const calls = [];
        const measure = makeFontMeasurer({ doc: fakeDoc({}, { calls }) });
        assert.equal(measure('serif', 'ab'), '6|50|10');
        assert.equal(calls[0], `${FONT_MEASURE_SIZE}px serif`);
        assert.equal(FONT_MEASURE_SIZE, 72);
        const bare = makeFontMeasurer({ doc: fakeDoc({}, { withBounds: false }) });
        assert.equal(bare('monospace', 'ab'), '2|0|0');
    });
});

describe('isFontInstalled', () => {
    const measure = makeFontMeasurer({ doc: fakeDoc({ 'Fira Code': 9 }) });
    const samples = ['mmm', 'lli'];

    it('detects a family that changes any base metric, quoting its name', () => {
        const calls = [];
        const traced = makeFontMeasurer({ doc: fakeDoc({ 'Fira Code': 9 }, { calls }) });
        assert.equal(isFontInstalled(traced, 'Fira Code', { samples }), true);
        assert.ok(calls.includes('72px "Fira Code", monospace'));
        assert.equal(isFontInstalled(measure, 'Hack', { samples }), false);
    });

    it('accepts shared baselines and custom bases', () => {
        const baselines = measureFontBaselines(measure, { samples });
        assert.equal(baselines.length, GENERIC_BASE_FONTS.length);
        assert.equal(baselines[0].length, samples.length);
        assert.equal(isFontInstalled(measure, 'Fira Code', { samples, baselines }), true);
        assert.equal(isFontInstalled(measure, 'Hack', { samples, baselines }), false);
        assert.equal(isFontInstalled(measure, 'Fira Code', { bases: ['serif'], samples }), true);
    });
});
