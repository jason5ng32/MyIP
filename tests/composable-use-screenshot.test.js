// Tests for the screenshot composable's pure helpers
// (frontend/composables/use-screenshot.js): font-embedding fallback,
// filename slugification, Retina SVG scaling options, border-radius extraction,
// the rounded clip path and the image-overlay layout helpers.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
    buildScaledCaptureOptions,
    containRect,
    offsetBoxWithin,
    readElementRadii,
    slugifyForFilename,
    toPngWithFontFallback,
    traceRoundedRectPath,
} from '../frontend/composables/use-screenshot.js';

const securityError = () => {
    const err = new Error("Failed to read the 'cssRules' property from 'CSSStyleSheet': Cannot access rules");
    err.name = 'SecurityError';
    return err;
};

describe('toPngWithFontFallback', () => {
    it('returns the first result when toPng succeeds', async () => {
        const calls = [];
        const toPng = async (el, opts) => { calls.push(opts); return 'data:png'; };
        const result = await toPngWithFontFallback(toPng, {}, { pixelRatio: 2 });
        assert.equal(result, 'data:png');
        assert.equal(calls.length, 1);
        assert.equal(calls[0].skipFonts, undefined);
    });

    it('retries with skipFonts on SecurityError, keeping other options', async () => {
        const calls = [];
        const toPng = async (el, opts) => {
            calls.push(opts);
            if (calls.length === 1) throw securityError();
            return 'data:png-nofonts';
        };
        const result = await toPngWithFontFallback(toPng, {}, { pixelRatio: 2, cacheBust: true });
        assert.equal(result, 'data:png-nofonts');
        assert.equal(calls.length, 2);
        assert.deepEqual(calls[1], { pixelRatio: 2, cacheBust: true, skipFonts: true });
    });

    it('propagates non-SecurityError failures without retrying', async () => {
        let calls = 0;
        const toPng = async () => { calls += 1; throw new Error('render failed'); };
        await assert.rejects(
            () => toPngWithFontFallback(toPng, {}, {}),
            { message: 'render failed' },
        );
        assert.equal(calls, 1);
    });

    it('propagates a SecurityError thrown again by the retry', async () => {
        let calls = 0;
        const toPng = async () => { calls += 1; throw securityError(); };
        await assert.rejects(
            () => toPngWithFontFallback(toPng, {}, {}),
            { name: 'SecurityError' },
        );
        assert.equal(calls, 2);
    });
});

describe('slugifyForFilename', () => {
    it('lowercases and hyphenates arbitrary text', () => {
        assert.equal(slugifyForFilename('My IP — Report! 2026'), 'my-ip-report-2026');
    });

    it('falls back when nothing usable remains', () => {
        assert.equal(slugifyForFilename('***', 'image'), 'image');
        assert.equal(slugifyForFilename('', 'shot'), 'shot');
    });
});

describe('buildScaledCaptureOptions', () => {
    it('scales the SVG viewport and root transform when dimensions are positive', () => {
        assert.deepEqual(buildScaledCaptureOptions(384, 620, 3), {
            width: 1152,
            height: 1860,
            pixelRatio: 1,
            backgroundColor: null,
            style: {
                transform: 'scale(3)',
                transformOrigin: 'top left',
                width: '384px',
                height: '620px',
                margin: '0',
            },
        });
    });

    it('defaults pixelRatio to 2 and rounds fractional scaled dimensions', () => {
        assert.deepEqual(buildScaledCaptureOptions(300, 400), {
            width: 600,
            height: 800,
            pixelRatio: 1,
            backgroundColor: null,
            style: {
                transform: 'scale(2)',
                transformOrigin: 'top left',
                width: '300px',
                height: '400px',
                margin: '0',
            },
        });

        const fractional = buildScaledCaptureOptions(355, 501, 2.5);
        assert.equal(fractional.width, 888);
        assert.equal(fractional.height, 1253);
        assert.equal(fractional.pixelRatio, 1);
        assert.equal(fractional.style.transform, 'scale(2.5)');
    });

    it('normalizes invalid or sub-1 pixelRatio values safely', () => {
        assert.equal(buildScaledCaptureOptions(100, 200, 0).width, 200);
        assert.equal(buildScaledCaptureOptions(100, 200, Number.NaN).width, 200);
        assert.equal(buildScaledCaptureOptions(100, 200, 0.5).width, 100);
        assert.equal(buildScaledCaptureOptions(100, 200, -3).width, 100);
    });

    it('falls back to pixelRatio-only options when element dimensions are unavailable', () => {
        assert.deepEqual(buildScaledCaptureOptions(0, 500, 3), {
            pixelRatio: 3,
            backgroundColor: null,
        });
        assert.deepEqual(buildScaledCaptureOptions(384, 0, 2), {
            pixelRatio: 2,
            backgroundColor: null,
        });
    });
});

describe('readElementRadii', () => {
    it('reads all four corner radii in CSS order and multiplies by scale', () => {
        const style = {
            borderTopLeftRadius: '16px',
            borderTopRightRadius: '12px',
            borderBottomRightRadius: '8px',
            borderBottomLeftRadius: '4px',
        };
        assert.deepEqual(readElementRadii(style, 3), [48, 36, 24, 12]);
        assert.deepEqual(readElementRadii(style), [16, 12, 8, 4]);
    });

    it('falls back to getPropertyValue and treats missing or non-numeric values as 0', () => {
        const cssStyle = {
            getPropertyValue: (prop) => ({
                'border-top-left-radius': '16px 10px',
                'border-top-right-radius': '0px',
                'border-bottom-right-radius': '',
                'border-bottom-left-radius': 'auto',
            }[prop] ?? ''),
        };
        assert.deepEqual(readElementRadii(cssStyle, 2), [32, 0, 0, 0]);
        assert.deepEqual(readElementRadii(null, 3), [0, 0, 0, 0]);
    });
});

describe('traceRoundedRectPath', () => {
    it('traces one roundRect over the full canvas in CSS corner order', () => {
        const calls = [];
        const ctx = {
            beginPath: () => calls.push(['beginPath']),
            roundRect: (...args) => calls.push(['roundRect', ...args]),
        };
        traceRoundedRectPath(ctx, 200, 100, [16, 12, 8, 4]);
        assert.deepEqual(calls, [['beginPath'], ['roundRect', 0, 0, 200, 100, [16, 12, 8, 4]]]);
    });

    it('fills missing corners with 0 and drops negative radii to 0', () => {
        const calls = [];
        const ctx = { beginPath: () => {}, roundRect: (...args) => calls.push(args[4]) };
        traceRoundedRectPath(ctx, 10, 10, [-3, 5]);
        assert.deepEqual(calls, [[0, 5, 0, 0]]);
    });
});

describe('offsetBoxWithin', () => {
    const node = (props) => ({ offsetLeft: 0, offsetTop: 0, clientLeft: 0, clientTop: 0, offsetWidth: 0, offsetHeight: 0, offsetParent: null, ...props });

    it('sums offsets up to a positioned root, adding borders on the way', () => {
        const root = node({ clientLeft: 1, clientTop: 1, offsetLeft: 500, offsetTop: 300 });
        const wrap = node({ offsetLeft: 18, offsetTop: 40, clientLeft: 2, clientTop: 3, offsetParent: root });
        const img = node({ offsetLeft: 90, offsetTop: 5, offsetWidth: 168, offsetHeight: 210, offsetParent: wrap });
        assert.deepEqual(offsetBoxWithin(img, root), { left: 111, top: 49, width: 168, height: 210 });
    });

    it('subtracts the root offset when both share an offset parent', () => {
        const stage = node({});
        const root = node({ offsetLeft: 24, offsetTop: 60, clientLeft: 1, clientTop: 1, offsetParent: stage });
        const img = node({ offsetLeft: 133, offsetTop: 108, offsetWidth: 168, offsetHeight: 210, offsetParent: stage });
        assert.deepEqual(offsetBoxWithin(img, root), { left: 109, top: 48, width: 168, height: 210 });
    });
});

describe('containRect', () => {
    it('fills a box of the same aspect', () => {
        assert.deepEqual(
            containRect({ left: 10, top: 20, width: 168, height: 210 }, 800, 1000),
            { left: 10, top: 20, width: 168, height: 210 },
        );
    });

    it('centres the image on the slack axis', () => {
        assert.deepEqual(
            containRect({ left: 0, top: 0, width: 300, height: 200 }, 100, 100),
            { left: 50, top: 0, width: 200, height: 200 },
        );
        assert.deepEqual(
            containRect({ left: 0, top: 0, width: 100, height: 300 }, 200, 100),
            { left: 0, top: 125, width: 100, height: 50 },
        );
    });

    it('answers null for an undecoded image or an empty box', () => {
        assert.equal(containRect({ left: 0, top: 0, width: 100, height: 100 }, 0, 0), null);
        assert.equal(containRect({ left: 0, top: 0, width: 0, height: 100 }, 800, 1000), null);
    });
});
