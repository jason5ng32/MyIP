// Purpose-built, permission-free local browser probes and pure classifiers for
// the Cyber Archetype Atlas: hardware rig, privacy stance, and craft hints.

import { detectOS } from '../../system-detect.js';
import { prefersReducedMotion } from '../../emoji-motion.js';
import { isRunningAsPwa } from '../../pwa.js';
import {
    COSMETIC_BAITS, COSMETIC_POLL_MS, COSMETIC_WAIT_MS,
} from '../adblock-test.js';
import { placeBait, readBaitHidden } from '../element-visibility.js';
import { isFontInstalled, makeFontMeasurer, measureFontBaselines } from '../../font-measurer.js';

const REFRESH_MAX_FRAMES = 10;
const REFRESH_TIMEOUT_MS = 140;
const HOST_CANDIDATE_TIMEOUT_MS = 180;
// How long wallets get to answer an EIP-6963 request.
export const EIP6963_WINDOW_MS = 120;

const MASKED_RENDERER_RE = /^(?:WebKit WebGL|Mozilla|ANGLE\s*\(Generic\))$/i;
const SWIFTSHADER_RE = /SwiftShader/i;
const UNKNOWN_GENERIC_GPU_RE = /^(?:WebKit WebGL|Mozilla|ANGLE\s*\(Generic\)|Apple GPU)$/i;
const LOW_GPU_RE = /SwiftShader|Basic Render Driver|llvmpipe|VirGL|Mali-|Adreno|PowerVR|Apple\s+A\d+(?:\s+(?:Pro|Bionic))?\s*GPU|Samsung\s+Xclipse/i;
const HIGH_GPU_RE = /\b(?:GeForce\s+RTX|RTX(?:\s+A\d+|\s*\d{3,4})?|GTX\s*(?:1080|[2345]\d{3})|Quadro|Radeon\s+(?:RX\s+[6789]\d{3}|Pro)|Apple\s+M\d+\s*(?:Pro|Max|Ultra))\b/i;
const MID_GPU_RE = /\b(?:Apple\s+M\d+|Intel(?:\(R\))?\s*(?:Arc|Iris(?:\s*(?:Xe|Plus|Pro))?|UHD|HD)|Iris\s*(?:Xe|Plus)|UHD\s+Graphics|Radeon|GeForce\s+GTX)\b/i;

const DEVTOOLS_GLOBALS = [
    '__VUE_DEVTOOLS_GLOBAL_HOOK__',
    '__REACT_DEVTOOLS_GLOBAL_HOOK__',
    '__REDUX_DEVTOOLS_EXTENSION__',
    '__SVELTE_DEVTOOLS_GLOBAL_HOOK__',
];
const WALLET_GLOBALS = ['ethereum', 'solana', 'phantom', 'okxwallet', 'rabby'];
// EIP-6963 ids of wallets a browser ships itself, not an installed extension.
export const BUILT_IN_WALLET_RDNS = ['com.brave.wallet', 'com.opera', 'com.opera.wallet'];
const BUILT_IN_WALLET_RDNS_SET = new Set(BUILT_IN_WALLET_RDNS);

const DEV_FONTS = [
    'JetBrains Mono', 'Fira Code', 'Cascadia Code', 'SF Mono',
    'Source Code Pro', 'Hack', 'Iosevka', 'Maple Mono',
];
// Licensed or downloaded families; none ships with a desktop OS.
const DESIGN_FONTS = [
    'Inter', 'Proxima Nova', 'Helvetica Now Display', 'Gotham',
    'Circular Std', 'Graphik', 'GT Walsheim Pro',
];
const FONT_PROBE_SAMPLES = ['mmmmmmmmmmlli0123456789'];

// --- Pure classifiers (Node-testable without DOM) ----------------------------

/**
 * Bucket a WebGL renderer/vendor string into high / mid / low / unknown rig tiers.
 */
export const classifyGpuTier = (renderer = '', vendor = '') => {
    const rawRenderer = String(renderer || '').trim();
    const rawVendor = String(vendor || '').trim();
    if (!rawRenderer || UNKNOWN_GENERIC_GPU_RE.test(rawRenderer)) return 'unknown';

    const combined = rawVendor ? `${rawVendor} ${rawRenderer}` : rawRenderer;
    if (LOW_GPU_RE.test(combined)) return 'low';
    if (HIGH_GPU_RE.test(combined)) return 'high';
    if (MID_GPU_RE.test(combined)) return 'mid';
    return 'unknown';
};

/**
 * Whether WebGL renderer info appears masked, clamped to software rendering,
 * or stripped of the debug renderer extension despite WebGL being available.
 */
export const isRendererMasked = (renderer = '', { hasWebGL = false } = {}) => {
    const value = String(renderer || '').trim();
    if (!value) return Boolean(hasWebGL);
    return MASKED_RENDERER_RE.test(value) || SWIFTSHADER_RE.test(value);
};

const GEEK_BROWSER_RE = /\b(?:Brave|LibreWolf|Waterfox|Zen|Vivaldi|Arc|OPRGX|Firefox|FxiOS)\/|\bOpera GX\b/i;
const PRERELEASE_RE = /(?:\b(?:Canary|Nightly|Dev)\b|Technology Preview)/i;

/**
 * Whether the visitor runs an enthusiast / geek browser or a pre-release channel.
 */
export const detectBrowserFlavor = ({ ua = '', hasBraveGlobal = false } = {}) => {
    const text = String(ua || '');
    return {
        isGeekBrowser: Boolean(hasBraveGlobal) || /\bBrave\b/i.test(text)
            || GEEK_BROWSER_RE.test(text) || PRERELEASE_RE.test(text),
    };
};

/**
 * Whether an installed wallet extension is present. EIP-6963 answers win:
 * any announced rdns outside BUILT_IN_WALLET_RDNS counts. With no answers,
 * a wallet global counts unless it is Brave's own (`isBraveWallet`).
 */
export const isWalletDetected = ({ rdns = [], walletGlobals = [] } = {}) => {
    const announced = (Array.isArray(rdns) ? rdns : [])
        .filter((id) => typeof id === 'string' && id.trim())
        .map((id) => id.trim().toLowerCase());
    if (announced.length > 0) return announced.some((id) => !BUILT_IN_WALLET_RDNS_SET.has(id));
    return (Array.isArray(walletGlobals) ? walletGlobals : [])
        .some((entry) => Boolean(entry) && entry.isBraveWallet !== true);
};

/**
 * Categorize public page-side extension hints without enumerating private IDs.
 */
export const detectExtensionHints = ({
    globals = {},
    hasWallet = false,
    hasThemeDom = false,
    hasWritingDom = false,
    hasTranslatorDom = false,
    hasExtensionUrlDom = false,
} = {}) => {
    const safeGlobals = globals && typeof globals === 'object' ? globals : {};
    const categories = [];

    if (DEVTOOLS_GLOBALS.some((key) => Boolean(safeGlobals[key]))) categories.push('devtools');
    if (hasWallet) categories.push('wallet');
    if (hasThemeDom) categories.push('theme');
    if (hasWritingDom) categories.push('writing');
    if (hasTranslatorDom) categories.push('translator');
    if (hasExtensionUrlDom) categories.push('extension-resource');

    return { categories, count: categories.length };
};

/**
 * Whether two identical deterministic canvas readbacks diverged due to noise;
 * null when either readback failed (nothing measured).
 */
export const isCanvasNoisy = (sampleA, sampleB) => (sampleA && sampleB ? sampleA !== sampleB : null);

const extractCandidateAddress = (entry) => {
    const text = String(entry || '').trim();
    if (!text) return '';
    if (text.startsWith('candidate:')) {
        const parts = text.split(/\s+/);
        return parts[4] || '';
    }
    return text;
};

/**
 * True when every exposed host ICE candidate uses `.local` mDNS obfuscation
 * instead of a raw LAN IP literal; null when no candidate was observed.
 */
export const isHostCandidateMasked = (candidates = []) => {
    if (!Array.isArray(candidates) || candidates.length === 0) return null;
    const addresses = candidates.map(extractCandidateAddress).filter(Boolean);
    if (addresses.length === 0) return null;
    return addresses.every((addr) => addr.toLowerCase().endsWith('.local'));
};

// Without canvas metrics nothing is measured: both lists are null, not empty.
const UNMEASURED_FONTS = { devFonts: null, designFonts: null };

// Curated developer and design font stacks via detached canvas metrics.
const probeFontsQuick = () => {
    try {
        const measure = makeFontMeasurer();
        if (!measure) return UNMEASURED_FONTS;
        const options = {
            samples: FONT_PROBE_SAMPLES,
            baselines: measureFontBaselines(measure, { samples: FONT_PROBE_SAMPLES }),
        };
        const isInstalled = (font) => isFontInstalled(measure, font, options);
        return {
            devFonts: DEV_FONTS.filter(isInstalled),
            designFonts: DESIGN_FONTS.filter(isInstalled),
        };
    } catch {
        return UNMEASURED_FONTS;
    }
};

// --- Browser-only collectors (degrade cleanly outside DOM) -------------------

const matchesMedia = (query) => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    try {
        return Boolean(window.matchMedia(query).matches);
    } catch {
        return false;
    }
};

const safeQuery = (selector) => {
    if (typeof document === 'undefined' || typeof document.querySelector !== 'function') return false;
    try {
        return Boolean(document.querySelector(selector));
    } catch {
        return false;
    }
};

const EXTENSION_SCHEMES = ['chrome-extension://', 'moz-extension://', 'safari-web-extension://'];
const EXTENSION_URL_SELECTOR = EXTENSION_SCHEMES.flatMap((scheme) => [
    `link[href^="${scheme}"]`,
    `script[src^="${scheme}"]`,
    `iframe[src^="${scheme}"]`,
    `img[src^="${scheme}"]`,
]).join(', ');

// EIP-6963 discovery: ask wallets to announce, collect their rdns briefly.
const collectAnnouncedWalletRdns = (windowMs = EIP6963_WINDOW_MS) => new Promise((resolve) => {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function'
        || typeof window.dispatchEvent !== 'function') {
        resolve([]);
        return;
    }
    const rdns = [];
    const onAnnounce = (event) => {
        const id = event?.detail?.info?.rdns;
        if (typeof id === 'string' && id) rdns.push(id);
    };
    window.addEventListener('eip6963:announceProvider', onAnnounce);
    try {
        window.dispatchEvent(new Event('eip6963:requestProvider'));
    } catch {
        // No Event constructor: only the legacy globals answer.
    }
    setTimeout(() => {
        window.removeEventListener('eip6963:announceProvider', onAnnounce);
        resolve(rdns);
    }, windowMs);
});

const readWalletGlobals = () => {
    if (typeof window === 'undefined') return [];
    const found = [];
    for (const key of WALLET_GLOBALS) {
        try {
            const value = window[key];
            if (value) found.push({ isBraveWallet: value.isBraveWallet === true });
        } catch {
            // Ignore inaccessible cross-realm properties.
        }
    }
    return found;
};

const probeWallet = async () => isWalletDetected({
    rdns: await collectAnnouncedWalletRdns(),
    walletGlobals: readWalletGlobals(),
});

const collectExtensionHintSignals = (hasWallet) => {
    const globals = {};
    if (typeof window !== 'undefined') {
        for (const key of DEVTOOLS_GLOBALS) {
            try {
                if (window[key]) globals[key] = true;
            } catch {
                // Ignore inaccessible cross-realm properties.
            }
        }
    }

    return {
        globals,
        hasWallet,
        hasThemeDom: safeQuery('style.darkreader, [data-darkreader-scheme], style.stylus, style[id^="stylus-"]'),
        hasWritingDom: safeQuery('grammarly-desktop-integration, grammarly-extension, [data-gr-ext-installed]'),
        hasTranslatorDom: safeQuery('[data-immersive-translate-walked]'),
        hasExtensionUrlDom: safeQuery(EXTENSION_URL_SELECTOR),
    };
};

const drawCanvasSample = () => {
    if (typeof document === 'undefined') return '';
    try {
        const canvas = document.createElement('canvas');
        canvas.width = 24;
        canvas.height = 12;
        const ctx = canvas.getContext('2d');
        if (!ctx) return '';
        ctx.fillStyle = '#1f2937';
        ctx.fillRect(0, 0, 24, 12);
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(8, 6, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f59e0b';
        ctx.font = '10px sans-serif';
        ctx.fillText('CS', 11, 10);
        return canvas.toDataURL();
    } catch {
        return '';
    }
};

const probeCanvasNoise = () => isCanvasNoisy(drawCanvasSample(), drawCanvasSample());

// Without a WebGL reading there is nothing to call masked or standard.
const NO_WEBGL = { gpuTier: 'unknown', webglMasked: null };

const probeWebGL = () => {
    if (typeof document === 'undefined') return NO_WEBGL;
    try {
        const canvas = document.createElement('canvas');
        const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
        if (!gl) return NO_WEBGL;

        let vendor = '';
        let renderer = '';
        let hasDebugInfo = false;
        try {
            const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
            if (debugInfo) {
                hasDebugInfo = true;
                vendor = String(gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) || '');
                renderer = String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '');
            } else {
                vendor = String(gl.getParameter(gl.VENDOR) || '');
                renderer = String(gl.getParameter(gl.RENDERER) || '');
            }
        } catch {
            // Treat unreadable WebGL parameters as masked.
        } finally {
            try { gl.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* ignore */ }
        }

        const webglMasked = !hasDebugInfo || isRendererMasked(renderer, { hasWebGL: true });
        return { gpuTier: classifyGpuTier(renderer, vendor), webglMasked };
    } catch {
        return NO_WEBGL;
    }
};

const probeGamut = () => {
    if (matchesMedia('(color-gamut: rec2020)')) return 'rec2020';
    if (matchesMedia('(color-gamut: p3)')) return 'p3';
    if (matchesMedia('(color-gamut: srgb)')) return 'srgb';
    return 'unknown';
};

const probeCustomFontScale = () => {
    if (typeof window === 'undefined' || typeof document === 'undefined' || !document.documentElement) {
        return false;
    }
    try {
        const size = Number.parseFloat(window.getComputedStyle(document.documentElement).fontSize);
        return Number.isFinite(size) && Math.abs(size - 16) >= 1;
    } catch {
        return false;
    }
};

const probeRefreshHz = () => new Promise((resolve) => {
    if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
        resolve(null);
        return;
    }

    let settled = false;
    let rafId = 0;
    const timestamps = [];

    const finish = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (rafId && typeof window.cancelAnimationFrame === 'function') {
            window.cancelAnimationFrame(rafId);
        }
        if (timestamps.length < 3) {
            resolve(null);
            return;
        }
        const deltas = [];
        for (let i = 1; i < timestamps.length; i += 1) {
            const dt = timestamps[i] - timestamps[i - 1];
            if (dt > 1 && dt < 200) deltas.push(dt);
        }
        if (deltas.length === 0) {
            resolve(null);
            return;
        }
        deltas.sort((a, b) => a - b);
        const medianMs = deltas[Math.floor(deltas.length / 2)];
        const hz = Math.round(1000 / medianMs);
        resolve(hz >= 20 && hz <= 480 ? hz : null);
    };

    const timer = setTimeout(finish, REFRESH_TIMEOUT_MS);

    const step = (now) => {
        if (settled) return;
        timestamps.push(now);
        if (timestamps.length >= REFRESH_MAX_FRAMES) {
            finish();
            return;
        }
        rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
});

// Zero-STUN local PeerConnection checks whether host candidates expose raw LAN
// IPs or are concealed behind `.local` mDNS addresses.
const probeHostCandidateMasked = () => new Promise((resolve) => {
    const PeerConnection = typeof window !== 'undefined'
        ? (window.RTCPeerConnection || window.webkitRTCPeerConnection)
        : null;
    if (!PeerConnection) {
        resolve(null);
        return;
    }

    let settled = false;
    let pc = null;
    const candidates = [];

    const finish = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        try { pc?.close(); } catch { /* ignore */ }
        resolve(isHostCandidateMasked(candidates));
    };

    const timer = setTimeout(finish, HOST_CANDIDATE_TIMEOUT_MS);

    try {
        pc = new PeerConnection({ iceServers: [] });
        pc.createDataChannel('atlas');
        pc.onicecandidate = (event) => {
            if (!event?.candidate) {
                finish();
                return;
            }
            const raw = event.candidate.address || event.candidate.candidate || '';
            if (raw) candidates.push(raw);
        };
        pc.onicegatheringstatechange = () => {
            if (pc?.iceGatheringState === 'complete') finish();
        };
        pc.createOffer()
            .then((offer) => pc.setLocalDescription(offer))
            .catch(finish);
    } catch {
        finish();
    }
});

/**
 * Resolve true as soon as `check()` holds, polled every `pollMs`; false once
 * `waitMs` passes without it.
 */
export const pollUntil = (check, { waitMs, pollMs }) => new Promise((resolve) => {
    const startedAt = Date.now();
    const tick = () => {
        let ok = false;
        try { ok = Boolean(check()); } catch { ok = false; }
        if (ok) { resolve(true); return; }
        const left = waitMs - (Date.now() - startedAt);
        if (left <= 0) { resolve(false); return; }
        setTimeout(tick, Math.min(pollMs, left));
    };
    setTimeout(tick, Math.min(pollMs, waitMs));
});

/**
 * Off-screen cosmetic bait check (COSMETIC_BAITS of the Adblock Test,
 * element-visibility.js): true once any bait is hidden, false after `waitMs`.
 * Runs on its own, apart from runCyberAtlasProbes, so its wait delays no other
 * probe.
 */
export const probeCosmeticAdblock = async ({
    waitMs = COSMETIC_WAIT_MS,
    pollMs = COSMETIC_POLL_MS,
} = {}) => {
    if (typeof document === 'undefined' || !document.body || typeof window === 'undefined') return false;

    let host = null;
    try {
        host = document.createElement('div');
        host.setAttribute('aria-hidden', 'true');
        host.style.cssText = 'position:fixed;left:-10000px;top:0;width:96px;pointer-events:none;';

        const baits = Object.values(COSMETIC_BAITS).map((spec) => placeBait(spec, host));

        document.body.appendChild(host);

        return await pollUntil(() => baits.some(readBaitHidden), { waitMs, pollMs });
    } catch {
        return false;
    } finally {
        host?.remove();
    }
};

const probeInstalledPwa = () => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    try {
        return isRunningAsPwa();
    } catch {
        return false;
    }
};

/**
 * Run the local browser probes concurrently within a ~250ms budget
 * (the cosmetic bait check is probeCosmeticAdblock, run by the caller).
 * Never requests permissions and degrades cleanly outside a browser DOM.
 */
export const runCyberAtlasProbes = async () => {
    const [refreshHz, hostCandidateMasked, hasWallet] = await Promise.all([
        probeRefreshHz(),
        probeHostCandidateMasked(),
        probeWallet(),
    ]);

    const hasWindow = typeof window !== 'undefined';
    const hasNavigator = typeof navigator !== 'undefined';

    const width = hasWindow && Number.isFinite(window.screen?.width) ? window.screen.width : 0;
    const dpr = hasWindow && Number.isFinite(window.devicePixelRatio) && window.devicePixelRatio > 0
        ? window.devicePixelRatio
        : 1;
    const physicalWidth = Math.round(width * dpr);
    const isExtended = Boolean(hasWindow && window.screen?.isExtended === true);
    const gamut = probeGamut();
    const hdr = matchesMedia('(dynamic-range: high)');
    const finePointer = matchesMedia('(pointer: fine)');
    const touchPoints = hasNavigator && Number.isFinite(navigator.maxTouchPoints)
        ? navigator.maxTouchPoints
        : 0;

    const cores = hasNavigator && Number.isFinite(navigator.hardwareConcurrency)
        ? navigator.hardwareConcurrency
        : null;
    const { gpuTier, webglMasked } = probeWebGL();
    const os = detectOS();
    const isMobileOS = Boolean(os.isIOS || os.isAndroid);

    const gpc = Boolean(hasNavigator && navigator.globalPrivacyControl === true);
    const dnt = Boolean(
        (hasNavigator && (navigator.doNotTrack === '1' || navigator.doNotTrack === 'yes'))
        || (hasWindow && window.doNotTrack === '1'),
    );
    const cookiesEnabled = hasNavigator && typeof navigator.cookieEnabled === 'boolean'
        ? navigator.cookieEnabled
        : null;
    const canvasRandomized = probeCanvasNoise();

    const darkScheme = matchesMedia('(prefers-color-scheme: dark)');
    const reducedMotion = prefersReducedMotion();
    const customFontScale = probeCustomFontScale();
    const { devFonts, designFonts } = probeFontsQuick();
    const extensions = detectExtensionHints(collectExtensionHintSignals(hasWallet));
    const installedPwa = probeInstalledPwa();

    const browserFlavor = detectBrowserFlavor({
        ua: hasNavigator ? (navigator.userAgent || '') : '',
        hasBraveGlobal: Boolean(hasNavigator && navigator.brave),
    });

    const localHour = new Date().getHours();

    return {
        screen: {
            physicalWidth,
            isExtended,
            refreshHz,
            gamut,
            hdr,
            finePointer,
            touchPoints,
        },
        hardware: {
            cores,
            gpuTier,
            isMobileOS,
        },
        privacy: {
            gpc,
            dnt,
            cookiesEnabled,
            canvasRandomized,
            webglMasked,
            hostCandidateMasked,
        },
        craft: {
            darkScheme,
            reducedMotion,
            customFontScale,
            devFonts,
            designFonts,
            extensions,
            browserFlavor,
            installedPwa,
            localHour,
        },
    };
};
