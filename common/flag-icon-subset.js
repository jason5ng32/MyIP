// Trims the circle-flags Iconify collection to the icons the app renders:
// two-letter country codes plus the named extras below. Used at build time by
// vite.config.js, which serves the result as the `virtual:flag-icons` module.

// Non-country icons referenced by name (the Pulse panels).
export const FLAG_ICON_EXTRAS = ['earth', 'xx'];

const isCountryCode = (name) => /^[a-z]{2}$/.test(name);

// `collection` is the package's icons.json; metadata (prefix, width, height,
// …) is kept. An alias stays when its name qualifies, and so does every
// icon or alias its parent chain reaches, so it still resolves.
export const subsetFlagIcons = (collection, extras = FLAG_ICON_EXTRAS) => {
    const icons = collection.icons ?? {};
    const aliases = collection.aliases ?? {};
    const wanted = (name) => isCountryCode(name) || extras.includes(name);

    const keptIcons = {};
    const keptAliases = {};
    const keep = (name) => {
        if (icons[name]) {
            keptIcons[name] = icons[name];
            return;
        }
        if (!aliases[name] || keptAliases[name]) return;
        keptAliases[name] = aliases[name];
        keep(aliases[name].parent);
    };

    for (const name of Object.keys(icons)) if (wanted(name)) keep(name);
    for (const name of Object.keys(aliases)) if (wanted(name)) keep(name);

    const { icons: _icons, aliases: _aliases, ...meta } = collection;
    return {
        ...meta,
        icons: keptIcons,
        ...(Object.keys(keptAliases).length > 0 && { aliases: keptAliases }),
    };
};
