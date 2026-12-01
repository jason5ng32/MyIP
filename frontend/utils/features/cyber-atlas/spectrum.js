// Geometry of a Cyber Archetype bipolar spectrum bar: the fill grows from the
// centre (50%) toward the axis's resolved pole, never thinner than a sliver.

export const SPECTRUM_MIN_FILL = 4;

/**
 * `{ left, width }` in percent of the track plus the gradient `angle` (deg)
 * that runs from the centre outward: 90 toward the high pole, 270 toward low.
 */
export const spectrumGeometry = ({ score, isHigh }) => {
    if (isHigh) {
        return { left: 50, width: Math.max(SPECTRUM_MIN_FILL, score - 50), angle: 90 };
    }
    const width = Math.max(SPECTRUM_MIN_FILL, 50 - score);
    return { left: Math.max(0, 50 - width), width, angle: 270 };
};
