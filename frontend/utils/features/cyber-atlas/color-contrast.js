// WCAG 2.x contrast ratio between two `#rrggbb` colours, used to check the
// share poster's code wordmark against its surface.

const channel = (byte) => {
    const v = byte / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};

// WCAG relative luminance (0 = black, 1 = white).
export const relativeLuminance = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => channel(parseInt(hex.slice(i, i + 2), 16)));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

// Contrast ratio from 1 (same) to 21 (black on white); order-independent.
export const contrastRatio = (a, b) => {
    const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
};
