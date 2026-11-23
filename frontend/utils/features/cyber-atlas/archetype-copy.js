// Locale copy for one Cyber Archetype (name, quote, portrait, traits, clan name)
// plus its clan palette — the one place the `cyberatlas.*`
// archetype keys are built, shared by the main stage, the atlas entry and the
// share poster.

import { clanOf } from '../../../data/cyber-atlas.js';

const TRAIT_KEYS = ['trait1', 'trait2', 'trait3'];

const EMPTY_COPY = Object.freeze({
    code: '',
    name: '',
    label: '',
    quote: '',
    quoted: '',
    portrait: '',
    traits: Object.freeze([]),
    clanName: '',
    palette: clanOf().palette,
});

/**
 * Copy for an archetype or an evaluation (anything with `code` and `clan`),
 * resolved through vue-i18n's `t`; empty strings when there is none.
 */
export const archetypeCopy = (archetype, t) => {
    if (!archetype?.code) return EMPTY_COPY;
    const { code } = archetype;
    const clan = clanOf(archetype.clan);
    const base = `cyberatlas.archetypes.${code}`;
    const name = t(`${base}.name`);
    const quote = t(`${base}.quote`);
    return {
        code,
        name,
        label: `${code} ${name}`,
        quote,
        quoted: t('cyberatlas.format.quoted', { quote }),
        portrait: t(`${base}.portrait`),
        traits: TRAIT_KEYS.map((key) => t(`${base}.${key}`)),
        clanName: t(`cyberatlas.clans.${clan.id}.name`),
        palette: clan.palette,
    };
};
