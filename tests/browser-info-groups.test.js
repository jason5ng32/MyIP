// Tests for frontend/utils/features/browser-info/groups.js (with
// support-features.js and raw-rows.js): the parameter groups, their counted
// rows and notes, the hero / connection / feature cards, fingerprint values
// stable across runs and insensitive to uncounted rows, and the report
// payload in the builder's shape.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { UAParser } from 'ua-parser-js';

import {
    buildBrowserInfo, withFeatureValues, PARAMETER_GROUPS, HASHED_GROUPS, RENDERING_COMPONENTS,
} from '../frontend/utils/features/browser-info/groups.js';
import { suppliedClientHints } from '../frontend/utils/features/browser-info/collect.js';
import { SUPPORT_FEATURES, checkSupportFeatures } from '../frontend/utils/features/browser-info/support-features.js';
import { flattenValue } from '../frontend/utils/features/browser-info/raw-rows.js';
import { REPORT_EVENT_BUILDERS } from '../frontend/utils/report/report-builders.js';

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36';

const SAFARI = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';
const CHROME_HINTS = {
    'sec-ch-ua': '"Chromium";v="138", "Google Chrome";v="138"',
    'sec-ch-ua-full-version-list': '"Chromium";v="138.0.7204.101", "Google Chrome";v="138.0.7204.101"',
    'sec-ch-ua-platform': '"macOS"', 'sec-ch-ua-platform-version': '"15.5.0"',
    'sec-ch-ua-arch': '"arm"', 'sec-ch-ua-bitness': '"64"', 'sec-ch-ua-model': '""', 'sec-ch-ua-mobile': '?0',
};

// The high-entropy values the same headers stand for (undefined = no hints).
const highEntropyOf = (headers) => headers && {
    platformVersion: headers['sec-ch-ua-platform-version']?.replaceAll('"', ''),
    architecture: headers['sec-ch-ua-arch']?.replaceAll('"', ''),
};

// collect.js' ua-parser fields for a UA string and its Client Hints headers.
const parsed = (ua, headers) => {
    const parser = new UAParser(ua, headers);
    return {
        ua,
        uaResult: JSON.parse(JSON.stringify(parser.getResult())),
        chResult: JSON.parse(JSON.stringify(parser.getResult().withClientHints())),
        clientHints: suppliedClientHints(highEntropyOf(headers)),
    };
};

const snapshot = (overrides = {}) => ({
    ...parsed(UA, CHROME_HINTS),
    maxTouchPoints: 0,
    languages: ['en-US', 'fr'],
    intlLocale: 'en-US',
    timeZone: 'UTC',
    dateSample: 'Saturday, January 31, 2026 at 1:45 PM',
    numberSample: '1,234,567.89',
    screen: { width: 1512, height: 982, availWidth: 1512, availHeight: 944, colorDepth: 30, pixelRatio: 2, innerWidth: 1200, innerHeight: 800 },
    media: {
        gamut: 'p3', dynamicRange: 'high', colorScheme: 'dark', reducedMotion: 'no-preference',
        contrast: 'no-preference', forcedColors: 'none', pointer: 'fine', hover: 'hover',
    },
    hardware: { cores: 10, deviceMemory: 8, gpu: 'ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified Version)' },
    privacy: { cookieEnabled: true, gpc: false, doNotTrack: null, localStorage: true, indexedDB: true, pdfViewer: true },
    features: Object.fromEntries(SUPPORT_FEATURES.map((feature, i) => [feature.id, i % 2 === 0])),
    rendering: { canvas: { commonPixelsHash: 'abc' }, fonts: ['Arial', 'Helvetica'], math: { acos: 1.4 } },
    ...overrides,
});

const TRACE = { tls: 'TLSv1.3', kex: 'X25519MLKEM768' };

const group = (info, id) => info.groups.find((g) => g.id === id);
const rowOf = (info, groupId, rowId) => group(info, groupId).rows.find((r) => r.id === rowId);
const counted = (info, id) => group(info, id).rows.filter((r) => r.hashed).map((r) => r.id);
const part = (info, id) => info.fingerprint.parts.find((p) => p.id === id);

describe('buildBrowserInfo — parameter groups', () => {
    it('lists the five parameter groups in order', () => {
        const info = buildBrowserInfo(snapshot(), { trace: TRACE });
        assert.deepEqual(info.groups.map((g) => g.id), PARAMETER_GROUPS);
    });

    it('counts the stable rows of each group', () => {
        const info = buildBrowserInfo(snapshot(), { trace: TRACE });
        assert.deepEqual(counted(info, 'system'), ['browser', 'engine', 'os', 'architecture', 'deviceType']);
        assert.deepEqual(counted(info, 'language'), ['languages', 'intlLocale', 'timeZone', 'dateSample', 'numberSample']);
        assert.deepEqual(counted(info, 'screen'), ['screenSize', 'colorDepth', 'colorGamut', 'dynamicRange']);
        assert.deepEqual(counted(info, 'hardware'), ['cores', 'deviceMemory', 'gpu', 'touchPoints', 'pointer', 'hover']);
        assert.deepEqual(counted(info, 'privacy'), ['cookies', 'gpc', 'dnt', 'localStorage', 'indexedDB', 'pdfViewer']);
    });

    it('notes what the UA string says when it differs, and fixed UA values', () => {
        const info = buildBrowserInfo(snapshot());
        assert.deepEqual(rowOf(info, 'system', 'browser').value, { type: 'text', text: 'Chrome 138.0.7204.101', mono: false });
        assert.deepEqual(rowOf(info, 'system', 'browser').notes, [{ key: 'uaSays', params: { value: 'Chrome 138.0.0.0' } }]);
        assert.deepEqual(rowOf(info, 'system', 'os').notes, [{ key: 'uaFrozen', params: { value: 'macOS 10.15.7' } }]);
        assert.deepEqual(rowOf(info, 'system', 'engine').notes, []);
        assert.equal(rowOf(info, 'system', 'browserUa'), undefined);
    });

    it('notes a version the browser does not provide', () => {
        const info = buildBrowserInfo(snapshot({
            ...parsed(SAFARI),
        }));
        assert.deepEqual(rowOf(info, 'system', 'os').value.text, 'macOS');
        assert.deepEqual(rowOf(info, 'system', 'os').notes, [
            { key: 'versionNotProvided' }, { key: 'uaFrozen', params: { value: 'macOS 10.15.7' } },
        ]);
        assert.deepEqual(rowOf(info, 'system', 'engine').notes, [{ key: 'versionNotProvided' }]);
        assert.deepEqual(rowOf(info, 'system', 'architecture').value, { type: 'na' });
    });

    it('marks unreadable values as not provided, never guessed', () => {
        const info = buildBrowserInfo(snapshot({
            hardware: { cores: null, deviceMemory: null, gpu: null },
            privacy: { cookieEnabled: true, gpc: null, doNotTrack: undefined, localStorage: true, indexedDB: true, pdfViewer: null },
        }));
        assert.deepEqual(rowOf(info, 'hardware', 'deviceMemory').value, { type: 'na' });
        assert.deepEqual(rowOf(info, 'hardware', 'deviceMemory').notes, []);
        assert.deepEqual(rowOf(info, 'privacy', 'gpc').value, { type: 'na' });
        assert.deepEqual(rowOf(info, 'privacy', 'dnt').value, { type: 'na' });
        assert.deepEqual(rowOf(info, 'privacy', 'pdfViewer').value, { type: 'na' });
    });

    it('notes zoom, computed and capped values; words DNT by state', () => {
        const info = buildBrowserInfo(snapshot());
        assert.deepEqual(rowOf(info, 'hardware', 'deviceMemory').value, { type: 'key', key: 'memory', params: { n: 8 } });
        assert.deepEqual(rowOf(info, 'hardware', 'deviceMemory').notes, [{ key: 'capped' }]);
        assert.deepEqual(rowOf(info, 'screen', 'pixelRatio').notes, [{ key: 'zoom' }]);
        assert.deepEqual(rowOf(info, 'screen', 'physicalSize').value.text, '3024 × 1964');
        assert.deepEqual(rowOf(info, 'screen', 'physicalSize').notes, [{ key: 'computed' }]);
        assert.deepEqual(rowOf(info, 'privacy', 'dnt').value, { type: 'key', key: 'dnt.unset' });
    });
});

describe('buildBrowserInfo — cards', () => {
    it('fills the hero from the resolved values', () => {
        const { hero } = buildBrowserInfo(snapshot(), { trace: TRACE });
        assert.equal(hero.name, 'Chrome');
        assert.equal(hero.major, '138');
        assert.equal(hero.version, '138.0.7204.101');
        assert.equal(hero.engine, 'Blink');
        assert.deepEqual(hero.tiles, [
            { id: 'system', parts: [{ text: 'macOS 15.5.0' }], sub: null },
            { id: 'device', parts: [{ key: 'deviceType.desktop' }, { text: 'ARM64' }], sub: null },
            { id: 'screen', parts: [{ text: '1512 × 982' }], sub: null },
            { id: 'language', parts: [{ text: 'en-US' }], sub: null },
            { id: 'timeZone', parts: [{ text: 'UTC+00:00' }], sub: { text: 'UTC' } },
        ]);
        assert.equal(hero.ua, UA);
    });

    it('leaves empty tiles for the page to mark as not provided', () => {
        const { hero } = buildBrowserInfo(snapshot({ languages: [], timeZone: null, screen: {} }));
        const tile = (id) => hero.tiles.find((t) => t.id === id);
        assert.deepEqual(tile('language').parts, []);
        assert.deepEqual(tile('screen').parts, []);
        assert.deepEqual(tile('timeZone'), { id: 'timeZone', parts: [], sub: null });
    });

    it('marks the iPad reading as estimated', () => {
        // The feature check's reading of an iPad asking for desktop sites.
        const ipad = parsed(SAFARI);
        ipad.chResult.device = { model: 'iPad', vendor: 'Apple', type: 'tablet' };
        const info = buildBrowserInfo(snapshot({
            ...ipad, maxTouchPoints: 5,
        }));
        assert.deepEqual(info.hero.tiles.slice(0, 2), [
            { id: 'system', parts: [{ text: 'iPadOS' }], sub: { key: 'estimated' } },
            { id: 'device', parts: [{ key: 'deviceType.tablet' }], sub: { key: 'estimated' } },
        ]);
        assert.equal(info.hero.major, '18');
        assert.deepEqual(rowOf(info, 'system', 'os').notes, [{ key: 'versionNotProvided' }, { key: 'probablyIpad' }]);
        assert.deepEqual(rowOf(info, 'system', 'deviceType').notes, [{ key: 'estimated' }]);
    });

    it('builds the connection card from the trace, null without one', () => {
        assert.equal(buildBrowserInfo(snapshot()).connection, null);
        assert.deepEqual(buildBrowserInfo(snapshot(), { trace: TRACE }).connection, {
            kex: { kind: 'pq', raw: 'X25519MLKEM768' }, tls: '1.3',
        });
        const classic = buildBrowserInfo(snapshot(), { trace: { kex: 'X25519', tls: null } }).connection;
        assert.deepEqual(classic, { kex: { kind: null, raw: 'X25519' }, tls: null });
    });

    it('counts supported features', () => {
        const { features } = buildBrowserInfo(snapshot());
        assert.equal(features.total, SUPPORT_FEATURES.length);
        assert.equal(features.supported, Math.ceil(SUPPORT_FEATURES.length / 2));
        assert.deepEqual(features.items.map((f) => f.id), SUPPORT_FEATURES.map((f) => f.id));
    });

    it('lists the fingerprint parts, rendering only with components', () => {
        const info = buildBrowserInfo(snapshot());
        assert.deepEqual(info.fingerprint.parts.map((p) => p.id), HASHED_GROUPS);
        assert.deepEqual(info.fingerprint.components.map((c) => c.id), ['canvas', 'fonts', 'math']);
        const bare = buildBrowserInfo(snapshot({ rendering: null }));
        assert.deepEqual(bare.fingerprint.parts.map((p) => p.id), HASHED_GROUPS.filter((id) => id !== 'rendering'));
    });
});

describe('withFeatureValues', () => {
    it('fills part, digest and overall values deterministically', async () => {
        const a = await withFeatureValues(buildBrowserInfo(snapshot(), { trace: TRACE }));
        const b = await withFeatureValues(buildBrowserInfo(snapshot(), { trace: TRACE }));
        for (const p of a.fingerprint.parts) assert.match(p.value, /^[0-9a-f]{8}$/, p.id);
        assert.match(a.fingerprint.overall, /^[0-9a-f]{16}$/);
        assert.equal(a.fingerprint.overall, b.fingerprint.overall);
        assert.match(a.fingerprint.components[0].digest, /^[0-9a-f]{8}$/);
    });

    it('ignores uncounted rows and the network answers', async () => {
        const base = await withFeatureValues(buildBrowserInfo(snapshot(), { trace: TRACE }));
        const zoomed = await withFeatureValues(buildBrowserInfo(snapshot({
            screen: { ...snapshot().screen, pixelRatio: 2.5, innerWidth: 900 },
            media: { ...snapshot().media, colorScheme: 'light' },
        })));
        assert.equal(part(zoomed, 'screen').value, part(base, 'screen').value);
        assert.equal(part(zoomed, 'language').value, part(base, 'language').value);
        assert.equal(zoomed.fingerprint.overall, base.fingerprint.overall);

        const otherGpu = await withFeatureValues(buildBrowserInfo(snapshot({
            hardware: { ...snapshot().hardware, gpu: 'Other GPU' },
        })));
        assert.notEqual(part(otherGpu, 'hardware').value, part(base, 'hardware').value);
        assert.equal(part(otherGpu, 'system').value, part(base, 'system').value);
        assert.notEqual(otherGpu.fingerprint.overall, base.fingerprint.overall);

        const otherFeatures = await withFeatureValues(buildBrowserInfo(snapshot({
            features: Object.fromEntries(SUPPORT_FEATURES.map((f) => [f.id, true])),
        })));
        assert.notEqual(part(otherFeatures, 'features').value, part(base, 'features').value);
    });

    it('leaves the values null where Web Crypto is missing', async () => {
        const info = buildBrowserInfo(snapshot());
        const original = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
        Object.defineProperty(globalThis, 'crypto', { value: {}, configurable: true });
        try {
            const result = await withFeatureValues(info);
            assert.equal(result.fingerprint.overall, null);
            assert.ok(result.fingerprint.parts.every((p) => p.value === null));
        } finally {
            Object.defineProperty(globalThis, 'crypto', original);
        }
    });
});

describe('report payload', () => {
    it('carries the resolved values in the builder shape, without the connection estimate', () => {
        const { report } = buildBrowserInfo(snapshot());
        assert.deepEqual(report.userAgent, {
            browser: { name: 'Chrome', version: '138.0.7204.101' },
            os: { name: 'macOS', version: '15.5.0' },
            engine: { name: 'Blink', version: '138.0.7204.101' },
        });
        const section = REPORT_EVENT_BUILDERS['browserinfo:finished'].build(report);
        assert.deepEqual(section.os, { name: 'macOS', version: '15.5.0' });
        assert.equal('connection' in section, false);
        assert.deepEqual(section.display, { width: 1512, height: 982, pixelRatio: 2 });
    });

    it('sends an OS without a version when the browser does not provide one', () => {
        const { report } = buildBrowserInfo(snapshot({
            ...parsed(SAFARI),
        }));
        assert.deepEqual(report.userAgent.os, { name: 'macOS' });
        assert.deepEqual(report.userAgent.engine, { name: 'WebKit' });
    });
});

describe('helpers', () => {
    it('renders only the known rendering components', () => {
        assert.deepEqual([...RENDERING_COMPONENTS], ['canvas', 'webgl', 'audio', 'fonts', 'math', 'speech']);
        assert.deepEqual(buildBrowserInfo(snapshot({ rendering: { permissions: {} } })).fingerprint.components, []);
    });

    it('checks features by existence, a throwing check reading false', () => {
        const result = checkSupportFeatures({
            win: { WebGLRenderingContext: () => {}, WebAssembly: {} },
            nav: { gpu: {}, get clipboard() { throw new Error('denied'); } },
            doc: {},
        });
        assert.equal(result.webgl, true);
        assert.equal(result.webgpu, true);
        assert.equal(result.wasm, true);
        assert.equal(result.clipboard, false);
        assert.equal(result.viewTransitions, false);
        assert.equal(Object.keys(result).length, SUPPORT_FEATURES.length);
    });

    it('flattens nested readings into leaf rows', () => {
        assert.deepEqual(flattenValue({ a: { b: [1, null] }, c: [], d: {} }), [
            { key: 'a.b[0]', value: '1' }, { key: 'a.b[1]', value: 'null' },
            { key: 'c', value: '[]' }, { key: 'd', value: '{}' },
        ]);
        assert.deepEqual(flattenValue('x'), [{ key: '·', value: 'x' }]);
    });
});
