// Tests for frontend/utils/features/browser-info/platform.js over real-shaped
// UA strings and `sec-ch-ua*` headers run through ua-parser-js: Client Hints
// win over the UA string, frozen UA values never pass as real ones (they
// become a UA-string note), architecture comes from Client Hints only, and a
// Mac UA the feature check calls an iPad reads as a probable iPad.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { UAParser } from 'ua-parser-js';

import { suppliedClientHints } from '../frontend/utils/features/browser-info/collect.js';
import { resolvePlatform } from '../frontend/utils/features/browser-info/platform.js';

const plain = (result) => JSON.parse(JSON.stringify(result));

// The high-entropy values the same headers stand for (undefined = no hints).
const highEntropyOf = (headers) => headers && {
    platformVersion: headers['sec-ch-ua-platform-version']?.replaceAll('"', ''),
    architecture: headers['sec-ch-ua-arch']?.replaceAll('"', ''),
};

// The snapshot fields collect.js stores; headers stand in for the browser's
// Client Hints (none = a browser without them).
const reading = (ua, headers) => {
    const parser = new UAParser(ua, headers);
    return {
        uaResult: plain(parser.getResult()),
        chResult: plain(parser.getResult().withClientHints()),
        clientHints: suppliedClientHints(highEntropyOf(headers)),
    };
};
const resolve = (ua, headers) => resolvePlatform(reading(ua, headers));

const UA = {
    chromeWin: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36',
    chromeMac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36',
    chromeLinux: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36',
    edgeWin: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36 Edg/138.0.0.0',
    chromeAndroid: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Mobile Safari/537.36',
    safariMac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
    safariIphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
    firefoxMac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:133.0) Gecko/20100101 Firefox/133.0',
    firefoxWin: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0',
    firefoxLinux: 'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0',
    win7: 'Mozilla/5.0 (Windows NT 6.1; Win64; x64; rv:115.0) Gecko/20100101 Firefox/115.0',
    cros: 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36',
};

// `sec-ch-ua*` request headers, as a Chromium browser sends them.
const hints = ({ brands, platform, platformVersion = '', arch = '', bitness = '', model = '', mobile = false }) => ({
    'sec-ch-ua': brands.map(([brand, version]) => `"${brand}";v="${version.split('.')[0]}"`).join(', '),
    'sec-ch-ua-full-version-list': brands.map(([brand, version]) => `"${brand}";v="${version}"`).join(', '),
    'sec-ch-ua-platform': `"${platform}"`,
    'sec-ch-ua-platform-version': `"${platformVersion}"`,
    'sec-ch-ua-arch': `"${arch}"`,
    'sec-ch-ua-bitness': `"${bitness}"`,
    'sec-ch-ua-model': `"${model}"`,
    'sec-ch-ua-mobile': mobile ? '?1' : '?0',
});

const GREASE = ['Not)A;Brand', '8.0.0.0'];
const CHROMIUM = ['Chromium', '138.0.7204.101'];
const CHROME = ['Google Chrome', '138.0.7204.101'];

const CHROME_WIN11 = hints({ brands: [GREASE, CHROMIUM, CHROME], platform: 'Windows', platformVersion: '19.0.0', arch: 'x86', bitness: '64' });
const CHROME_MAC = hints({ brands: [GREASE, CHROMIUM, CHROME], platform: 'macOS', platformVersion: '15.5.0', arch: 'arm', bitness: '64' });

describe('Chromium with Client Hints', () => {
    it('shows Windows 11 from Client Hints, the NT token as the UA reading', () => {
        const p = resolve(UA.chromeWin, CHROME_WIN11);
        assert.deepEqual(p.browser, {
            primary: { name: 'Chrome', version: '138.0.7204.101' },
            uaRow: { name: 'Chrome', version: '138.0.0.0' },
        });
        assert.deepEqual(p.os, {
            primary: { name: 'Windows', version: '11', probableIpad: false },
            uaRow: 'Windows NT 10.0',
            uaFrozen: true,
        });
        assert.deepEqual(p.engine, { name: 'Blink', version: '138.0.7204.101' });
        assert.deepEqual(p.arch, { value: 'x86-64', uaRow: null });
        assert.deepEqual(p.device, { type: 'desktop', probable: false });
        assert.equal(p.model, undefined);
    });

    it('keeps Windows 10 from Client Hints even though the UA value is frozen', () => {
        const p = resolve(UA.chromeWin, hints({ brands: [CHROMIUM, CHROME], platform: 'Windows', platformVersion: '10.0.0' }));
        assert.deepEqual(p.os.primary, { name: 'Windows', version: '10', probableIpad: false });
        assert.equal(p.os.uaRow, 'Windows NT 10.0');
    });

    it('names Edge and its own version, the Chromium version as the engine', () => {
        const p = resolve(UA.edgeWin, hints({
            brands: [['Microsoft Edge', '138.0.3351.83'], ['Not_A Brand', '24.0.0.0'], CHROMIUM],
            platform: 'Windows', platformVersion: '19.0.0', arch: 'x86', bitness: '32',
        }));
        assert.deepEqual(p.browser.primary, { name: 'Edge', version: '138.0.3351.83' });
        assert.deepEqual(p.browser.uaRow, { name: 'Edge', version: '138.0.0.0' });
        assert.deepEqual(p.engine, { name: 'Blink', version: '138.0.7204.101' });
        assert.deepEqual(p.arch, { value: 'x86', uaRow: 'x86-64' });
    });

    it('names Brave from its brand, the UA string reading as Chrome', () => {
        const p = resolve(UA.chromeLinux, hints({ brands: [GREASE, CHROMIUM, ['Brave', '138.0.7204.101']], platform: 'Linux' }));
        assert.deepEqual(p.browser.primary, { name: 'Brave', version: '138.0.7204.101' });
        assert.deepEqual(p.browser.uaRow, { name: 'Chrome', version: '138.0.0.0' });
        assert.deepEqual(p.os.primary, { name: 'Linux', version: null, probableIpad: false });
        assert.equal(p.os.uaRow, null);
    });

    it('names Brave from the feature check when the brand list reads as Chrome', () => {
        const r = reading(UA.chromeMac, CHROME_MAC);
        r.chResult.browser.name = 'Brave';
        const p = resolvePlatform(r);
        assert.equal(p.browser.primary.name, 'Brave');
        assert.deepEqual(p.browser.uaRow, { name: 'Chrome', version: '138.0.0.0' });
    });

    it('shows macOS from Client Hints, the frozen UA version as its own note', () => {
        const p = resolve(UA.chromeMac, CHROME_MAC);
        assert.deepEqual(p.os, {
            primary: { name: 'macOS', version: '15.5.0', probableIpad: false },
            uaRow: 'macOS 10.15.7',
            uaFrozen: true,
        });
        assert.deepEqual(p.arch, { value: 'ARM64', uaRow: null });
        assert.equal(p.model, undefined);
    });

    it('takes the Android phone model from Client Hints over the reduced UA', () => {
        const p = resolve(UA.chromeAndroid, hints({
            brands: [CHROMIUM, CHROME], platform: 'Android', platformVersion: '15.0.0', model: 'Pixel 9', mobile: true,
        }));
        assert.deepEqual(p.browser.primary, { name: 'Chrome', version: '138.0.7204.101' });
        assert.deepEqual(p.browser.uaRow, { name: 'Chrome', version: '138.0.0.0' });
        assert.deepEqual(p.os, {
            primary: { name: 'Android', version: '15.0.0', probableIpad: false },
            uaRow: 'Android 10',
            uaFrozen: true,
        });
        assert.deepEqual(p.device, { type: 'mobile', probable: false });
        assert.deepEqual(p.model, { value: 'Pixel 9' });
        assert.deepEqual(p.arch, { value: null, uaRow: null });
    });
});

describe('Client Hints with fields missing', () => {
    const brands = [GREASE, CHROMIUM, CHROME];
    const without = (headers, ...names) => Object.fromEntries(Object.entries(headers).filter(([name]) => !names.includes(name)));

    it('tells which hints were supplied', () => {
        assert.deepEqual(suppliedClientHints({ platformVersion: '19.0.0', architecture: 'x86' }), { osVersion: true, architecture: true });
        assert.deepEqual(suppliedClientHints({ platformVersion: '', architecture: 'x86' }), { osVersion: false, architecture: true });
        assert.deepEqual(suppliedClientHints({ platformVersion: '19.0.0' }), { osVersion: true, architecture: false });
        for (const none of [undefined, null, {}]) {
            assert.deepEqual(suppliedClientHints(none), { osVersion: false, architecture: false });
        }
    });

    it('withholds both frozen values when neither is supplied, empty or absent', () => {
        for (const headers of [
            hints({ brands, platform: 'Windows' }),
            without(CHROME_WIN11, 'sec-ch-ua-platform-version', 'sec-ch-ua-arch'),
        ]) {
            const p = resolve(UA.chromeWin, headers);
            assert.deepEqual(p.os, {
                primary: { name: 'Windows', version: null, probableIpad: false },
                uaRow: 'Windows NT 10.0',
                uaFrozen: true,
            });
            assert.deepEqual(p.arch, { value: null, uaRow: 'x86-64' });
            assert.deepEqual(p.browser.primary, { name: 'Chrome', version: '138.0.7204.101' });
        }
    });

    it('shows only the one supplied', () => {
        const versionOnly = resolve(UA.chromeWin, hints({ brands, platform: 'Windows', platformVersion: '19.0.0' }));
        assert.equal(versionOnly.os.primary.version, '11');
        assert.deepEqual(versionOnly.arch, { value: null, uaRow: 'x86-64' });

        const archOnly = resolve(UA.chromeWin, hints({ brands, platform: 'Windows', arch: 'x86', bitness: '64' }));
        assert.equal(archOnly.os.primary.version, null);
        assert.equal(archOnly.os.uaRow, 'Windows NT 10.0');
        assert.deepEqual(archOnly.arch, { value: 'x86-64', uaRow: null });
    });

    it('shows a UA version that is not frozen', () => {
        const ua = UA.chromeWin.replace('NT 10.0', 'NT 6.1');
        assert.deepEqual(resolve(ua, hints({ brands, platform: 'Windows' })).os, {
            primary: { name: 'Windows', version: '7', probableIpad: false }, uaRow: null, uaFrozen: false,
        });
    });

    it('never lends the UA version to another OS, and notes the UA reading', () => {
        const ua = UA.chromeWin.replace('NT 10.0', 'NT 6.1');
        assert.deepEqual(resolve(ua, hints({ brands, platform: 'Linux' })).os, {
            primary: { name: 'Linux', version: null, probableIpad: false }, uaRow: 'Windows NT 6.1', uaFrozen: false,
        });
    });
});

describe('UA string only', () => {
    it('never shows a frozen OS or WebKit version (Safari on macOS)', () => {
        const p = resolve(UA.safariMac);
        assert.deepEqual(p.browser, { primary: { name: 'Safari', version: '18.1' }, uaRow: null });
        assert.deepEqual(p.os, {
            primary: { name: 'macOS', version: null, probableIpad: false },
            uaRow: 'macOS 10.15.7',
            uaFrozen: true,
        });
        assert.deepEqual(p.engine, { name: 'WebKit', version: null });
        assert.deepEqual(p.arch, { value: null, uaRow: null });
        assert.deepEqual(p.device, { type: 'desktop', probable: false });
        assert.equal(p.model, undefined);
    });

    it('never shows a frozen OS version (Firefox on macOS and Windows)', () => {
        const mac = resolve(UA.firefoxMac);
        assert.deepEqual(mac.os.primary, { name: 'macOS', version: null, probableIpad: false });
        assert.equal(mac.os.uaRow, 'macOS 10.15');
        assert.deepEqual(mac.engine, { name: 'Gecko', version: '133.0' });

        const win = resolve(UA.firefoxWin);
        assert.deepEqual(win.os.primary, { name: 'Windows', version: null, probableIpad: false });
        assert.equal(win.os.uaRow, 'Windows NT 10.0');
        assert.deepEqual(win.arch, { value: null, uaRow: 'x86-64' });
    });

    it('keeps a UA version no browser freezes, with no note', () => {
        const win7 = resolve(UA.win7);
        assert.deepEqual(win7.os, { primary: { name: 'Windows', version: '7', probableIpad: false }, uaRow: null, uaFrozen: false });
        const iphone = resolve(UA.safariIphone);
        assert.deepEqual(iphone.os.primary, { name: 'iOS', version: '18.1', probableIpad: false });
        assert.equal(iphone.browser.primary.name, 'Safari');
        assert.deepEqual(iphone.device, { type: 'mobile', probable: false });
        assert.deepEqual(iphone.model, { value: 'iPhone' });
    });

    it('reads Linux without a version, its architecture as a UA note', () => {
        const p = resolve(UA.firefoxLinux);
        assert.deepEqual(p.os, { primary: { name: 'Linux', version: null, probableIpad: false }, uaRow: null, uaFrozen: false });
        assert.deepEqual(p.arch, { value: null, uaRow: 'x86-64' });
    });

    it('keeps only the major of a reduced Chromium version; model "K" is not provided', () => {
        const p = resolve(UA.chromeAndroid);
        assert.deepEqual(p.browser, { primary: { name: 'Chrome', version: '138' }, uaRow: null });
        assert.deepEqual(p.engine, { name: 'Blink', version: '138' });
        assert.deepEqual(p.os.primary, { name: 'Android', version: null, probableIpad: false });
        assert.equal(p.os.uaRow, 'Android 10');
        assert.deepEqual(p.model, { value: null });

        const cros = resolve(UA.cros);
        assert.deepEqual(cros.os.primary, { name: 'Chrome OS', version: null, probableIpad: false });
        assert.equal(cros.os.uaRow, 'Chrome OS 14541.0.0');
    });

    it('reads a Mac UA the feature check calls an iPad as a probable iPad', () => {
        const r = reading(UA.safariMac);
        r.chResult.device = { ...r.chResult.device, model: 'iPad', type: 'tablet' };
        const p = resolvePlatform(r);
        assert.deepEqual(p.os, {
            primary: { name: 'iPadOS', version: null, probableIpad: true },
            uaRow: 'macOS 10.15.7',
            uaFrozen: true,
        });
        assert.deepEqual(p.device, { type: 'tablet', probable: true });
        assert.equal(p.model, undefined);
    });

    it('reads an unknown UA as nothing at all', () => {
        for (const ua of ['curl/8.0', '']) {
            assert.deepEqual(resolve(ua), {
                browser: { primary: null, uaRow: null },
                os: { primary: null, uaRow: null, uaFrozen: false },
                engine: null,
                arch: { value: null, uaRow: null },
                device: { type: 'desktop', probable: false },
                model: undefined,
            });
        }
    });
});
