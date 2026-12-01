// Pure 4-axis archetype scorer. Turns normalized
// homepage network snapshots and browser-local probe readings into deterministic
// 0–100 axis scores, a 4-letter archetype code ([N|R][O|S][L|H][V|T]), and the
// top locale-free signal identifiers driving each axis.

import { ATLAS_AXES, CYBER_ARCHETYPES, ARCHETYPE_BY_CODE, ATLAS_SIGNAL_SET } from '../../../data/cyber-atlas.js';
import { summarizeNetworkExits } from './place.js';

const MIN_SCORE = 5;
const MAX_SCORE = 97;
const MAX_SIGNALS_PER_AXIS = 3;

const AXIS_BY_KEY = Object.fromEntries(ATLAS_AXES.map((axis) => [axis.key, axis]));

const UTILITY_EXTENSION_CATEGORIES = new Set([
    'theme',
    'writing',
    'translator',
    'extension-resource',
]);

const clampScore = (value) => Math.max(MIN_SCORE, Math.min(MAX_SCORE, Math.round(value)));

// Pick up to MAX_SIGNALS_PER_AXIS registered signals ordered by weight descending.
const pickSignals = (candidates) => {
    const seen = new Set();
    return [...candidates]
        .sort((a, b) => b.weight - a.weight)
        .filter((entry) => ATLAS_SIGNAL_SET.has(entry.id) && !seen.has(entry.id) && (seen.add(entry.id), true))
        .slice(0, MAX_SIGNALS_PER_AXIS)
        .map((entry) => entry.id);
};

const resolveAxis = (axisMeta, rawScore, highSignals, lowSignals) => {
    const score = clampScore(rawScore);
    const isHigh = score >= 50;
    const letter = isHigh ? axisMeta.high : axisMeta.low;
    const pct = Math.max(51, isHigh ? score : 100 - score);

    return {
        key: axisMeta.key,
        low: axisMeta.low,
        high: axisMeta.high,
        score,
        letter,
        isHigh,
        pct,
        signals: pickSignals(isHigh ? highSignals : lowSignals),
    };
};

// --- Axis 1: Route (N Native <-> R Roaming) ---------------------------------

const scoreRouteAxis = (net = {}) => {
    let score = 18;
    const highSignals = [];
    const lowSignals = [];

    if (net.hasMultiCountryExits === true) {
        score += 42;
        highSignals.push({ id: 'multi_country_exits', weight: 42 });
    } else if (Array.isArray(net.exitCountries) && net.exitCountries.length === 1) {
        lowSignals.push({ id: 'single_country_exit', weight: 30 });
    }

    if (net.tzMatchesExit === false) {
        score += 30;
        highSignals.push({ id: 'tz_exit_mismatch', weight: 30 });
    } else if (net.tzMatchesExit === true) {
        lowSignals.push({ id: 'tz_exit_aligned', weight: 24 });
    }

    if (net.hasDatacenterOrProxyIp === true) {
        score += 24;
        highSignals.push({ id: 'datacenter_or_proxy_exit', weight: 24 });
    }

    if (net.webrtcMismatch === true) {
        score += 22;
        highSignals.push({ id: 'webrtc_exit_mismatch', weight: 22 });
    }

    if (net.dnsCrossBorder === true) {
        score += 20;
        highSignals.push({ id: 'dns_cross_border', weight: 20 });
    } else if (Array.isArray(net.dnsCountries) && net.dnsCountries.length > 0 && net.dnsCrossBorder === false) {
        lowSignals.push({ id: 'local_dns_aligned', weight: 20 });
    }

    if (net.langMatchesExit === false) {
        score += 12;
        highSignals.push({ id: 'lang_exit_mismatch', weight: 12 });
    } else if (net.langMatchesExit === true) {
        lowSignals.push({ id: 'lang_exit_aligned', weight: 16 });
    }

    return resolveAxis(AXIS_BY_KEY.route, score, highSignals, lowSignals);
};

// --- Axis 2: Stance (O Open <-> S Shielded) ---------------------------------

const scoreStanceAxis = (privacy = {}, net = {}) => {
    let score = 18;
    const highSignals = [];
    const lowSignals = [];

    if (privacy.adblockCosmeticHidden === true) {
        score += 34;
        highSignals.push({ id: 'adblock_active', weight: 34 });
    } else if (privacy.adblockCosmeticHidden === false) {
        lowSignals.push({ id: 'open_ad_path', weight: 30 });
    }

    if (privacy.canvasRandomized === true) {
        score += 30;
        highSignals.push({ id: 'canvas_shield', weight: 30 });
    } else if (privacy.canvasRandomized === false) {
        lowSignals.push({ id: 'standard_canvas', weight: 24 });
    }

    if (net.webrtcBlocked === true) {
        score += 26;
        highSignals.push({ id: 'webrtc_blocked', weight: 26 });
    } else if (net.webrtcRan === true && net.webrtcBlocked === false) {
        lowSignals.push({ id: 'webrtc_open', weight: 22 });
    }

    if (privacy.webglMasked === true) {
        score += 24;
        highSignals.push({ id: 'webgl_masked', weight: 24 });
    }

    if (privacy.cookiesEnabled === false) {
        score += 20;
        highSignals.push({ id: 'cookies_restricted', weight: 20 });
    } else if (privacy.cookiesEnabled === true) {
        lowSignals.push({ id: 'default_cookies', weight: 18 });
    }

    if (privacy.gpc === true || privacy.dnt === true) {
        score += 18;
        highSignals.push({ id: 'privacy_signal_on', weight: 18 });
    }

    // Modern desktop browsers mask local WebRTC host candidates with mDNS by
    // default, so this carries only a gentle nudge and never flips stock Chrome
    // to Shielded on its own.
    if (privacy.hostCandidateMasked === true) {
        score += 8;
        highSignals.push({ id: 'webrtc_mdns_masked', weight: 8 });
    }

    return resolveAxis(AXIS_BY_KEY.stance, score, highSignals, lowSignals);
};

// --- Axis 3: Rig (L Light <-> H Heavy) --------------------------------------
// Accepts browser-reported hardware values as-is without compensating for
// anti-fingerprint clamping.

const scoreRigAxis = (screen = {}, hardware = {}) => {
    const touchPoints = Number(screen.touchPoints) || 0;
    const isMobileTouch = hardware.isMobileOS === true
        || (screen.finePointer === false && touchPoints > 0);
    const isDesktop = screen.finePointer === true && hardware.isMobileOS !== true;

    let score = isMobileTouch ? 10 : (isDesktop ? 44 : 32);
    const highSignals = [];
    const lowSignals = [];

    if (isMobileTouch) {
        lowSignals.push({ id: 'touch_mobile_posture', weight: 34 });
    }

    if (hardware.gpuTier === 'high') {
        score += 28;
        highSignals.push({ id: 'discrete_or_pro_gpu', weight: 28 });
    } else if (hardware.gpuTier === 'low') {
        score -= 8;
        lowSignals.push({ id: 'lightweight_gpu', weight: 26 });
    }

    const cores = Number(hardware.cores) || 0;
    if (cores >= 10) {
        score += 16;
        highSignals.push({ id: 'many_cpu_threads', weight: 16 });
    } else if (cores >= 8) {
        score += 10;
        highSignals.push({ id: 'many_cpu_threads', weight: 10 });
    } else if (cores > 0 && cores <= 4) {
        score -= 6;
        lowSignals.push({ id: 'compact_cpu_threads', weight: 24 });
    }

    const refreshHz = Number(screen.refreshHz) || 0;
    if (refreshHz >= 100) {
        score += 14;
        highSignals.push({ id: 'high_refresh_display', weight: 14 });
    } else if (refreshHz > 0 && refreshHz <= 75) {
        lowSignals.push({ id: 'standard_60hz_panel', weight: 18 });
    }

    if (screen.isExtended === true) {
        score += 12;
        highSignals.push({ id: 'multi_screen_desk', weight: 12 });
    }

    const physicalWidth = Number(screen.physicalWidth) || 0;
    if (physicalWidth >= 2560 && !isMobileTouch) {
        score += 10;
        highSignals.push({ id: 'retina_desktop_viewport', weight: 10 });
    }

    if (screen.gamut === 'p3' || screen.gamut === 'rec2020' || screen.hdr === true) {
        score += 8;
        highSignals.push({ id: 'wide_gamut_or_hdr', weight: 8 });
    }

    return resolveAxis(AXIS_BY_KEY.rig, score, highSignals, lowSignals);
};

// --- Axis 4: Craft (V Vanilla <-> T Tinkered) -------------------------------

const scoreCraftAxis = (craft = {}, net = {}) => {
    let score = 20;
    const highSignals = [];
    const lowSignals = [];

    const categories = Array.isArray(craft.extensions?.categories) ? craft.extensions.categories : [];
    const extCount = Number(craft.extensions?.count ?? categories.length) || 0;
    const hasDevOrWallet = categories.some((category) => category === 'devtools' || category === 'wallet');
    const hasUtilityExt = categories.some((category) => UTILITY_EXTENSION_CATEGORIES.has(category))
        || (extCount > 0 && !hasDevOrWallet);

    if (hasDevOrWallet) {
        score += 28;
        highSignals.push({ id: 'dev_or_wallet_extensions', weight: 28 });
    }
    if (hasUtilityExt) {
        score += 18;
        highSignals.push({ id: 'utility_extensions', weight: 18 });
    }
    if (craft.extensions && extCount === 0) {
        lowSignals.push({ id: 'clean_no_extensions', weight: 14 });
    }

    const devFonts = Array.isArray(craft.devFonts) ? craft.devFonts : [];
    const designFonts = Array.isArray(craft.designFonts) ? craft.designFonts : [];

    if (devFonts.length > 0) {
        score += 22;
        highSignals.push({ id: 'coding_font_stack', weight: 22 });
    }
    if (designFonts.length >= 2) {
        score += 12;
        highSignals.push({ id: 'design_font_stack', weight: 12 });
    }
    if (Array.isArray(craft.devFonts) && devFonts.length === 0 && designFonts.length < 2) {
        lowSignals.push({ id: 'system_default_fonts', weight: 22 });
    }

    if (craft.browserFlavor?.isGeekBrowser === true) {
        score += 22;
        highSignals.push({ id: 'geek_browser_flavor', weight: 22 });
    } else if (craft.browserFlavor?.isGeekBrowser === false) {
        lowSignals.push({ id: 'mainstream_stock_browser', weight: 20 });
    }

    if (craft.darkScheme === true) {
        score += 14;
        highSignals.push({ id: 'dark_mode_habit', weight: 14 });
    } else if (craft.darkScheme === false) {
        lowSignals.push({ id: 'light_default_theme', weight: 14 });
    }

    if (craft.reducedMotion === true || craft.customFontScale === true) {
        score += 10;
        highSignals.push({ id: 'custom_ui_prefs', weight: 10 });
    }

    if (craft.installedPwa === true) {
        score += 8;
        highSignals.push({ id: 'installed_pwa', weight: 8 });
    }

    if (net.hasDualStack === true && net.isHttp3 === true) {
        score += 8;
        highSignals.push({ id: 'modern_dual_stack_h3', weight: 8 });
    }

    if (typeof craft.localHour === 'number' && Number.isFinite(craft.localHour)
        && craft.localHour >= 0 && craft.localHour < 5) {
        score += 8;
        highSignals.push({ id: 'night_owl_session', weight: 8 });
    }

    return resolveAxis(AXIS_BY_KEY.craft, score, highSignals, lowSignals);
};

// --- Public API -------------------------------------------------------------

/**
 * Evaluate network snapshots and local browser probes into an archetype
 * result with per-axis scores, winning letters, dominant percentages, and
 * matched locale-free signal IDs. Input: `{ snapshots, trace, browser,
 * anonymityByIp, localProbes }` (`anonymityByIp`: card ip → anonymity code).
 */
export const evaluateArchetype = (input = {}) => {
    const safeInput = input && typeof input === 'object' ? input : {};
    const snapshots = safeInput.snapshots && typeof safeInput.snapshots === 'object'
        ? safeInput.snapshots
        : {};
    const localProbes = safeInput.localProbes && typeof safeInput.localProbes === 'object'
        ? safeInput.localProbes
        : {};

    const networkSummary = summarizeNetworkExits({
        ip: snapshots.ipinfo,
        webrtc: snapshots.webrtc,
        dns: snapshots.dnsleak,
        trace: safeInput.trace,
        browser: safeInput.browser,
        anonymityByIp: safeInput.anonymityByIp,
    });

    const route = scoreRouteAxis(networkSummary);
    const stance = scoreStanceAxis(localProbes.privacy, networkSummary);
    const rig = scoreRigAxis(localProbes.screen, localProbes.hardware);
    const craft = scoreCraftAxis(localProbes.craft, networkSummary);

    const axes = { route, stance, rig, craft };
    const axisList = [route, stance, rig, craft];
    const code = axisList.map((axis) => axis.letter).join('');
    const archetype = ARCHETYPE_BY_CODE.get(code) ?? CYBER_ARCHETYPES[0];

    return {
        code: archetype.code,
        clan: archetype.clan,
        archetype,
        axes,
        axisList,
        networkSummary,
    };
};
