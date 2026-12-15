// CSS custom properties the Cyber Archetype views bind once on a wrapper so
// their children colour themselves with classes (`text-(--clan)`,
// `bg-(--poster-panel-bg)` …): the clan accent on the page, and the share
// poster's resolved surface colours.

/** `--clan`: the palette's `primary`. */
export const clanCssVars = (palette) => ({
    '--clan': palette.primary,
});

// resolvePosterStyle key → custom property name.
const POSTER_VARS = {
    primary: '--poster-primary',
    accent: '--poster-accent',
    codeText: '--poster-code',
    frameBorder: '--poster-frame',
    textPrimary: '--poster-text',
    textSecondary: '--poster-text-secondary',
    textMuted: '--poster-muted',
    panelBg: '--poster-panel-bg',
    panelBorder: '--poster-panel-border',
    bubbleBg: '--poster-bubble-bg',
    pillBg: '--poster-pill-bg',
    pillBorder: '--poster-pill-border',
    pillText: '--poster-pill-text',
    trackBg: '--poster-track',
    tickBg: '--poster-tick',
    dotRing: '--poster-dot-ring',
};

export const POSTER_VAR_NAMES = Object.freeze(Object.values(POSTER_VARS));

/**
 * `--poster-*` properties for a `resolvePosterStyle()` result. Every value is
 * a concrete colour: the PNG capture copies computed styles, which resolve
 * `var()` but would keep any `color-mix()` the browser leaves unresolved.
 */
export const posterCssVars = (style) => Object.fromEntries(
    Object.entries(POSTER_VARS).map(([key, name]) => [name, style[key]]),
);
