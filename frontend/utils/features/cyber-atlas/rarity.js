// Rarity of one Cyber Archetype: its share of the tally's results, from a
// GET /api/cyberatlas/tally answer. Additive smoothing starts every archetype
// at 1 / 16, so a rarity shows from the first result.

import { CYBER_ARCHETYPES } from '../../../data/cyber-atlas.js';

const KNOWN_CODES = new Set(CYBER_ARCHETYPES.map((item) => item.code));

const isCount = (n) => Number.isSafeInteger(n) && n >= 0;

// `(count + 1) / (total + 16)`, or null for an unknown code or a malformed answer.
export const archetypeRarity = (tally, code) => {
    if (!KNOWN_CODES.has(code)) return null;
    const counts = tally?.counts;
    if (typeof counts !== 'object' || counts === null || !Object.hasOwn(counts, code)) return null;
    const { total } = tally;
    const count = counts[code];
    if (!isCount(total) || !isCount(count) || count > total) return null;
    return (count + 1) / (total + KNOWN_CODES.size);
};

// A rarity as a locale percent with up to one decimal.
export const formatRarity = (rarity, locale) => {
    try {
        return new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 }).format(rarity);
    } catch {
        return `${(rarity * 100).toFixed(1)}%`;
    }
};
