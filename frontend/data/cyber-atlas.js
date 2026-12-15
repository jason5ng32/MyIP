// Static registry for the Cyber Archetype Atlas: the four orthogonal axes,
// four clans with their accent palettes, the sixteen archetype definitions,
// and the closed set of locale-free signal identifiers emitted by the scorer.

const deepFreeze = (value) => {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
        Object.freeze(value);
        for (const prop of Object.values(value)) deepFreeze(prop);
    }
    return value;
};

// The four axes in code order: [N|R][O|S][L|H][V|T].
// Scores below 50 resolve to `low`; scores at or above 50 resolve to `high`.
export const ATLAS_AXES = deepFreeze([
    { key: 'route', low: 'N', high: 'R' },
    { key: 'stance', low: 'O', high: 'S' },
    { key: 'rig', low: 'L', high: 'H' },
    { key: 'craft', low: 'V', high: 'T' },
]);

// Hex `#rrggbb` + alpha (0-1) → `rgba()`; the one alpha notation for clan colours.
export const withAlpha = (hex, alpha) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    return `rgba(${r}, ${g}, ${b}, ${Math.round(alpha * 1000) / 1000})`;
};

// Palette keys: `primary` fill, `secondary` highlight, `light` / `deep` tints
// and translucent `softBg` / `softBorder` derived from `primary`.
const buildPalette = ({ primary, ...rest }) => ({
    primary,
    ...rest,
    softBg: withAlpha(primary, 0.12),
    softBorder: withAlpha(primary, 0.3),
});

// Four clans formed by the first two axes (Route × Stance), each paired with
// a distinct hue family: violet (RS), cyan (RO), emerald (NS), and amber (NO).
export const ATLAS_CLANS = deepFreeze({
    RS: {
        id: 'RS',
        axes: ['R', 'S'],
        palette: buildPalette({
            primary: '#8b5cf6',
            secondary: '#a78bfa',
            light: '#ede9fe',
            deep: '#2e1065',
        }),
    },
    RO: {
        id: 'RO',
        axes: ['R', 'O'],
        palette: buildPalette({
            primary: '#06b6d4',
            secondary: '#38bdf8',
            light: '#cffafe',
            deep: '#083344',
        }),
    },
    NS: {
        id: 'NS',
        axes: ['N', 'S'],
        palette: buildPalette({
            primary: '#10b981',
            secondary: '#34d399',
            light: '#d1fae5',
            deep: '#022c22',
        }),
    },
    NO: {
        id: 'NO',
        axes: ['N', 'O'],
        palette: buildPalette({
            primary: '#f59e0b',
            secondary: '#fbbf24',
            light: '#fef3c7',
            deep: '#451a03',
        }),
    },
});

// Clan record for a clan id; unknown ids fall back to RS.
export const clanOf = (id) => (Object.hasOwn(ATLAS_CLANS, id) ? ATLAS_CLANS[id] : ATLAS_CLANS.RS);

const buildArchetype = (code) => ({
    code,
    clan: code.slice(0, 2),
    letters: {
        route: code[0],
        stance: code[1],
        rig: code[2],
        craft: code[3],
    },
});

// All sixteen archetypes in clan order (RS, RO, NS, NO).
export const CYBER_ARCHETYPES = deepFreeze([
    // Shadows clan (RS--)
    buildArchetype('RSHT'),
    buildArchetype('RSHV'),
    buildArchetype('RSLT'),
    buildArchetype('RSLV'),

    // Voyagers clan (RO--)
    buildArchetype('ROHT'),
    buildArchetype('ROHV'),
    buildArchetype('ROLT'),
    buildArchetype('ROLV'),

    // Bastions clan (NS--)
    buildArchetype('NSHT'),
    buildArchetype('NSHV'),
    buildArchetype('NSLT'),
    buildArchetype('NSLV'),

    // Natives clan (NO--)
    buildArchetype('NOHT'),
    buildArchetype('NOHV'),
    buildArchetype('NOLT'),
    buildArchetype('NOLV'),
]);

export const ARCHETYPE_BY_CODE = new Map(CYBER_ARCHETYPES.map((archetype) => [archetype.code, archetype]));

// Archetype for a raw code (trimmed, case-insensitive; an array uses its first
// entry, as a repeated route query does); undefined when unknown.
export const findArchetype = (raw) => {
    const value = Array.isArray(raw) ? raw[0] : raw;
    return typeof value === 'string' ? ARCHETYPE_BY_CODE.get(value.trim().toUpperCase()) : undefined;
};

// Closed set of locale-free signal identifiers emitted per axis by scorer.js.
export const ATLAS_SIGNAL_IDS = deepFreeze([
    // Route (R / N)
    'multi_country_exits',
    'tz_exit_mismatch',
    'lang_exit_mismatch',
    'dns_cross_border',
    'webrtc_exit_mismatch',
    'datacenter_or_proxy_exit',
    'single_country_exit',
    'tz_exit_aligned',
    'lang_exit_aligned',
    'local_dns_aligned',

    // Stance (S / O)
    'adblock_active',
    'canvas_shield',
    'webgl_masked',
    'webrtc_blocked',
    'webrtc_mdns_masked',
    'privacy_signal_on',
    'cookies_restricted',
    'open_ad_path',
    'standard_canvas',
    'webrtc_open',
    'default_cookies',

    // Rig (H / L)
    'discrete_or_pro_gpu',
    'many_cpu_threads',
    'high_refresh_display',
    'wide_gamut_or_hdr',
    'multi_screen_desk',
    'retina_desktop_viewport',
    'touch_mobile_posture',
    'compact_cpu_threads',
    'standard_60hz_panel',
    'lightweight_gpu',

    // Craft (T / V)
    'dev_or_wallet_extensions',
    'utility_extensions',
    'coding_font_stack',
    'design_font_stack',
    'geek_browser_flavor',
    'dark_mode_habit',
    'modern_dual_stack_h3',
    'night_owl_session',
    'installed_pwa',
    'custom_ui_prefs',
    'clean_no_extensions',
    'system_default_fonts',
    'mainstream_stock_browser',
    'light_default_theme',
]);

export const ATLAS_SIGNAL_SET = new Set(ATLAS_SIGNAL_IDS);
