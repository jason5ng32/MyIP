// Lightweight QR Code SVG helper backed by `uqr` for the Cyber Archetype Atlas
// share poster. Supports all ISO QR versions automatically.

import { renderSVG } from 'uqr';
import { POSTER_INK, POSTER_PAPER } from './poster.js';

/**
 * Render a UTF-8 string as a standalone, crisp SVG QR Code with explicit inline
 * fills so `html-to-image` (`useScreenshot`) serializes it without CSS loss.
 */
export const renderQrSvg = (text, {
    size = 88,
    quietZone = 3,
    darkColor = POSTER_INK,
    lightColor = POSTER_PAPER,
} = {}) => {
    const border = Math.max(1, Math.round(Number(quietZone) || 3));
    const pixelSize = Math.max(16, Math.round(Number(size) || 88));
    const rawSvg = renderSVG(String(text ?? ''), {
        ecc: 'M',
        border,
        whiteColor: lightColor,
        blackColor: darkColor,
    });
    return rawSvg.replace(
        '<svg ',
        `<svg width="${pixelSize}" height="${pixelSize}" shape-rendering="crispEdges" role="img" aria-label="QR Code" `,
    );
};
