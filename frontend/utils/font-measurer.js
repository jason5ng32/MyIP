// Canvas font detection: measures a sample on a detached 2D canvas (no DOM
// insertion, no reflow) and calls a family installed when it renders with
// other metrics than the generic family it would fall back to.

export const FONT_MEASURE_SIZE = 72;
export const GENERIC_BASE_FONTS = Object.freeze(['monospace', 'sans-serif', 'serif']);

/**
 * `(font, sample) => 'width|ascent|descent'`, or null without a 2D canvas.
 * Engines without actualBoundingBox* degrade to width-only.
 */
export const makeFontMeasurer = ({ doc = globalThis.document, size = FONT_MEASURE_SIZE } = {}) => {
    if (!doc || typeof doc.createElement !== 'function') return null;
    const context = doc.createElement('canvas').getContext('2d');
    if (!context) return null;
    return (font, sample) => {
        context.font = `${size}px ${font}`;
        const metrics = context.measureText(sample);
        return [
            metrics.width,
            metrics.actualBoundingBoxAscent ?? 0,
            metrics.actualBoundingBoxDescent ?? 0,
        ].join('|');
    };
};

/** Signatures of every base × sample pair, `[baseIndex][sampleIndex]`. */
export const measureFontBaselines = (measure, { bases = GENERIC_BASE_FONTS, samples }) =>
    bases.map((base) => samples.map((sample) => measure(base, sample)));

/**
 * Whether `family` differs from any base on any sample. Pass `baselines`
 * (from measureFontBaselines, same bases and samples) to share them across
 * candidates. The family is quoted: an unquoted multi-word name is invalid
 * CSS and the whole font shorthand would be dropped.
 */
export const isFontInstalled = (measure, family, {
    bases = GENERIC_BASE_FONTS,
    samples,
    baselines = measureFontBaselines(measure, { bases, samples }),
}) => bases.some((base, baseIndex) => samples.some((sample, sampleIndex) =>
    measure(`"${family}", ${base}`, sample) !== baselines[baseIndex][sampleIndex]));
