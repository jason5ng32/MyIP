// Static 4:5 transparent WebP character illustration helpers (`800x1000` under
// `public/cyber-atlas/`) and pre-reveal 16-archetype ensemble staging helpers
// for Cyber Archetype Atlas.

import { CYBER_ARCHETYPES, findArchetype } from '../../../data/cyber-atlas.js';

export const TOTEM_WIDTH = 800;
export const TOTEM_HEIGHT = 1000;
export const TOTEM_ASPECT = TOTEM_WIDTH / TOTEM_HEIGHT;

// 3-tier theatrical group-photo formation (`5 + 6 + 5 = 16`) balanced across
// outward-facing silhouettes and the four clan palettes for desktop/tablet.
export const ENSEMBLE_TIERS_DESKTOP = Object.freeze([
    Object.freeze(['RSHV', 'RSLV', 'ROHT', 'ROLT', 'NSLV']),
    Object.freeze(['RSHT', 'RSLT', 'ROHV', 'ROLV', 'NSHV', 'NOHT']),
    Object.freeze(['NSHT', 'NSLT', 'NOHV', 'NOLT', 'NOLV']),
]);

// 4-tier compact mobile group-photo formation (`4 x 4 = 16`, one clan per row).
export const ENSEMBLE_TIERS_MOBILE = Object.freeze([
    Object.freeze(['RSHT', 'RSHV', 'RSLT', 'RSLV']),
    Object.freeze(['ROHT', 'ROHV', 'ROLT', 'ROLV']),
    Object.freeze(['NSHT', 'NSHV', 'NSLT', 'NSLV']),
    Object.freeze(['NOHT', 'NOHV', 'NOLT', 'NOLV']),
]);

const resolveArchetype = (code) => findArchetype(code) ?? CYBER_ARCHETYPES[0];

/**
 * Resolve the same-origin transparent WebP illustration URL for an archetype code.
 */
export const archetypeTotemSrc = (code) => (
    `/cyber-atlas/${resolveArchetype(code).code.toLowerCase()}.webp`
);

/**
 * Return true when `code` matches every unlocked trait letter in
 * `collectedLetters` (`[{ letter, unlocked }, ...]`), narrowing `16 -> 8 -> 4 -> 2`.
 */
export const matchesCollectedLetters = (code, collectedLetters = []) => {
    const normalized = resolveArchetype(code).code;
    for (let i = 0; i < 4; i += 1) {
        const slot = collectedLetters[i];
        if (slot?.unlocked && slot.letter && normalized[i] !== slot.letter) {
            return false;
        }
    }
    return true;
};
