// Pure share-card helpers for the Cyber Archetype Atlas: deployment-neutral
// QR target URL resolution and Dark/Light poster surface palettes. Actual PNG
// capture rides `useScreenshot` (`html-to-image`).

import { clanOf, withAlpha } from '../../../data/cyber-atlas.js';

const DEFAULT_SLUG = 'cyberatlas';
const FALLBACK_ORIGIN = 'https://localhost';

// Ink / paper pair shared by the light poster surface and its QR code.
export const POSTER_INK = '#0f172a';
export const POSTER_PAPER = '#ffffff';

// Share of ink mixed into the clan primary for the code wordmark on the light
// surface, where the bare primary is too pale for display text.
const CODE_INK_SHARE = 0.35;

// sRGB mix of two `#rrggbb` colours; `share` is the weight of `b`.
const mixHex = (a, b, share) => `#${[1, 3, 5].map((i) => {
    const [x, y] = [a, b].map((hex) => parseInt(hex.slice(i, i + 2), 16));
    return Math.round(x + (y - x) * share).toString(16).padStart(2, '0');
}).join('')}`;

/**
 * Resolve the canonical deployment-neutral share URL for the poster QR code
 * from `VITE_SITE_URL` (preferred when configured as an HTTP/HTTPS origin) or
 * a Location-like object, alongside the cleaned site URL for poster display.
 */
export const resolveShareTarget = (
    loc = globalThis.window?.location,
    slug = DEFAULT_SLUG,
    envSiteUrl = (import.meta.env ?? {}).VITE_SITE_URL,
) => {
    const cleanSlug = String(slug || DEFAULT_SLUG).replace(/^\/+|\/+$/g, '') || DEFAULT_SLUG;
    const siteUrl = String(envSiteUrl ?? '').trim().replace(/\/+$/, '');
    let origin = FALLBACK_ORIGIN;

    if (/^https?:\/\/[^/\s]+$/i.test(siteUrl)) {
        origin = siteUrl;
    } else if (loc && typeof loc === 'object') {
        const rawProtocol = typeof loc.protocol === 'string' ? loc.protocol.toLowerCase() : '';
        const rawHost = typeof loc.host === 'string' ? loc.host.trim() : '';
        const rawOrigin = typeof loc.origin === 'string' ? loc.origin.trim() : '';
        const hasHttpOrigin = /^https?:\/\/[^/\s]+$/i.test(rawOrigin);

        if ((rawProtocol === 'http:' || rawProtocol === 'https:') && rawHost) {
            origin = hasHttpOrigin ? rawOrigin.replace(/\/+$/, '') : `${rawProtocol}//${rawHost}`;
        } else if (!rawProtocol && hasHttpOrigin) {
            try {
                const parsed = new URL(rawOrigin);
                if ((parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.host) {
                    origin = parsed.origin;
                }
            } catch {
                // Keep localhost fallback when origin cannot be parsed.
            }
        }
    }

    return {
        shareUrl: `${origin}/tools/${cleanSlug}`,
        siteUrl,
    };
};

/**
 * Preview scale (0–1, 3 decimals, rounded down) that fits a poster of `width`
 * into `available` px; 1 when it already fits or either size is unknown.
 */
export const posterPreviewScale = (available, width) => {
    if (!(available > 0) || !(width > 0) || available >= width) return 1;
    return Math.floor((available / width) * 1000) / 1000;
};

/**
 * Resolve explicit inline style colors for the standalone share poster so its
 * Cyber Dark and Editorial Light themes stay independent of the page theme.
 * Colours are fixed by design: the poster is a theme-independent image with
 * its own light / dark choice, so it never reads site tokens.
 */
export const resolvePosterStyle = (clanId, theme = 'dark') => {
    const { primary, secondary, light, deep, softBg, softBorder } = clanOf(clanId).palette;
    const isDark = theme !== 'light';

    return {
        isDark,
        primary,
        secondary,
        accent: isDark ? secondary : primary,
        codeText: isDark ? secondary : mixHex(primary, POSTER_INK, CODE_INK_SHARE),
        background: isDark
            ? `radial-gradient(circle at 50% 18%, ${withAlpha(primary, 0.22)}, transparent 56%), linear-gradient(155deg, #080d1a 0%, #0f172a 55%, #090e1c 100%)`
            : `radial-gradient(circle at 50% 18%, ${withAlpha(primary, 0.118)}, transparent 56%), linear-gradient(155deg, #fbfcfe 0%, #f3f6fb 55%, #eef2f7 100%)`,
        frameBorder: withAlpha(primary, isDark ? 0.333 : 0.25),
        textPrimary: isDark ? '#f8fafc' : POSTER_INK,
        textSecondary: isDark ? '#cbd5e1' : '#334155',
        textMuted: isDark ? '#94a3b8' : '#64748b',
        panelBg: isDark ? 'rgba(15, 23, 42, 0.72)' : 'rgba(255, 255, 255, 0.88)',
        panelBorder: isDark ? 'rgba(148, 163, 184, 0.18)' : 'rgba(15, 23, 42, 0.10)',
        pillBg: isDark ? softBg : light,
        pillBorder: softBorder,
        pillText: isDark ? secondary : deep,
        trackBg: isDark ? 'rgba(148, 163, 184, 0.20)' : 'rgba(15, 23, 42, 0.10)',
        tickBg: isDark ? 'rgba(148, 163, 184, 0.45)' : 'rgba(15, 23, 42, 0.28)',
        dotRing: isDark ? POSTER_INK : POSTER_PAPER,
    };
};
