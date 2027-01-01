// Browser-only collectors for Browser Information: one snapshot of what
// this browser reports to scripts (collectSnapshot) and the trace of a
// public test endpoint. Nothing here prompts for a permission; the trace is
// the only request.

import { fetchWithTimeout } from '../../fetch-with-timeout.js';
import { readWebGLInfo } from '../../webgl-info.js';
import { checkSupportFeatures } from './support-features.js';
import { readConnectionTrace } from './connection.js';
import { RENDERING_COMPONENTS } from './groups.js';

// A fixed public endpoint, so every deployment (dev, self-hosts) reads one;
// the speed test uses the same.
export const TRACE_URL = 'https://speed.cloudflare.com/cdn-cgi/trace';
const TRACE_TIMEOUT_MS = 3000;

const finite = (value) => (Number.isFinite(value) ? value : null);

// The first of `values` the media feature matches, null for none.
const mediaValue = (feature, values) => {
    if (typeof window.matchMedia !== 'function') return null;
    try {
        return values.find((value) => window.matchMedia(`(${feature}: ${value})`).matches) ?? null;
    } catch {
        return null;
    }
};

const storageAvailable = (read) => {
    try {
        return Boolean(read());
    } catch {
        return false;
    }
};

// Formatting samples in the browser's own default locale — deliberately not
// the UI locale (time-utils), as the browser's default is what is reported.
const FORMAT_SAMPLE_DATE = Date.UTC(2026, 0, 31, 13, 45);
const formatSamples = () => {
    try {
        return {
            dateSample: new Intl.DateTimeFormat(undefined, { dateStyle: 'full', timeStyle: 'short', timeZone: 'UTC' })
                .format(FORMAT_SAMPLE_DATE),
            numberSample: new Intl.NumberFormat().format(1234567.89),
        };
    } catch {
        return { dateSample: null, numberSample: null };
    }
};

// thumbmarkjs' rendering components, read as the browser gives them.
// `stabilize: []` drops the library's default rules, which leave some
// components out on some browsers (private mode, iframes); logging and the
// collect beacon are off, so nothing is sent anywhere.
const collectRendering = async () => {
    try {
        const { Thumbmark } = await import('@thumbmarkjs/thumbmarkjs');
        const tm = new Thumbmark({
            include: [...RENDERING_COMPONENTS], stabilize: [], logging: false, collect_beacon: false,
        });
        const result = await tm.get();
        return result?.components ?? null;
    } catch (error) {
        console.warn('Browser Information: rendering components unavailable', error);
        return null;
    }
};

const supplied = (value) => typeof value === 'string' && value.trim() !== '';

/**
 * Which Client Hints a high-entropy reading actually carries: browsers may
 * leave a field out or empty, where ua-parser-js keeps the UA string's value.
 */
export const suppliedClientHints = (values) => ({
    osVersion: supplied(values?.platformVersion),
    architecture: supplied(values?.architecture),
});

// ua-parser-js' two readings (platform.js): the UA string alone, and with
// Client Hints (Chromium; the UA reading alone when they fail) and its
// feature checks (Brave, iPad) merged in, plus the hints supplied. Plain
// objects: results carry methods.
const parseUa = async (ua) => {
    const { UAParser } = await import('ua-parser-js');
    const parser = new UAParser(ua);
    const plain = (result) => JSON.parse(JSON.stringify(result));
    const uaResult = plain(parser.getResult());
    try {
        const withHints = await parser.getResult().withClientHints();
        const values = await navigator.userAgentData?.getHighEntropyValues(['platformVersion', 'architecture']);
        return { uaResult, chResult: plain(withHints.withFeatureCheck()), clientHints: suppliedClientHints(values) };
    } catch {
        return { uaResult, chResult: plain(parser.getResult().withFeatureCheck()), clientHints: suppliedClientHints() };
    }
};

/**
 * Everything the page reads from the browser itself, in one object.
 */
export const collectSnapshot = async () => {
    const ua = navigator.userAgent || '';
    const intl = (() => {
        try { return Intl.DateTimeFormat().resolvedOptions(); } catch { return {}; }
    })();
    const [parsed, rendering] = await Promise.all([parseUa(ua), collectRendering()]);
    const gl = readWebGLInfo();

    return {
        ua,
        ...parsed,
        maxTouchPoints: finite(navigator.maxTouchPoints),
        languages: Array.isArray(navigator.languages) && navigator.languages.length
            ? [...navigator.languages]
            : [navigator.language].filter(Boolean),
        intlLocale: intl.locale ?? null,
        timeZone: intl.timeZone ?? null,
        ...formatSamples(),
        screen: {
            width: finite(screen.width),
            height: finite(screen.height),
            availWidth: finite(screen.availWidth),
            availHeight: finite(screen.availHeight),
            colorDepth: finite(screen.colorDepth),
            pixelRatio: finite(window.devicePixelRatio),
            innerWidth: finite(window.innerWidth),
            innerHeight: finite(window.innerHeight),
        },
        media: {
            gamut: mediaValue('color-gamut', ['rec2020', 'p3', 'srgb']),
            dynamicRange: mediaValue('dynamic-range', ['high', 'standard']),
            colorScheme: mediaValue('prefers-color-scheme', ['dark', 'light']),
            reducedMotion: mediaValue('prefers-reduced-motion', ['reduce', 'no-preference']),
            contrast: mediaValue('prefers-contrast', ['more', 'less', 'custom', 'no-preference']),
            forcedColors: mediaValue('forced-colors', ['active', 'none']),
            pointer: mediaValue('pointer', ['fine', 'coarse', 'none']),
            hover: mediaValue('hover', ['hover', 'none']),
        },
        hardware: {
            cores: finite(navigator.hardwareConcurrency),
            deviceMemory: finite(navigator.deviceMemory),
            gpu: gl?.renderer || null,
        },
        privacy: {
            cookieEnabled: typeof navigator.cookieEnabled === 'boolean' ? navigator.cookieEnabled : null,
            gpc: typeof navigator.globalPrivacyControl === 'boolean' ? navigator.globalPrivacyControl : null,
            doNotTrack: navigator.doNotTrack,
            localStorage: storageAvailable(() => window.localStorage),
            indexedDB: storageAvailable(() => window.indexedDB),
            pdfViewer: typeof navigator.pdfViewerEnabled === 'boolean' ? navigator.pdfViewerEnabled : null,
        },
        features: checkSupportFeatures({ win: window, nav: navigator, doc: document }),
        rendering,
    };
};

/**
 * The connection fields between this browser and the test endpoint, or
 * null when it does not answer with a trace (blocked, offline, too slow).
 */
export const fetchConnectionTrace = async (fetcher = fetchWithTimeout, { timeoutMs = TRACE_TIMEOUT_MS } = {}) => {
    // One deadline for the request and the body read.
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetcher(TRACE_URL, { timeoutMs, cache: 'no-store', signal: controller.signal });
        if (!res?.ok) return null;
        return readConnectionTrace(await res.text());
    } catch {
        return null;
    } finally {
        clearTimeout(timer);
    }
};
