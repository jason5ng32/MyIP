// index.html is hand-maintained outside the bundle: its boot-screen copy
// (QUIPS / SLOW_HINTS), its JSON-LD and its language picker can't import
// common/locale-registry.js. This spec reads the file as text and holds those
// three inline copies to the registry, so a typo or a half-done sync fails here
// instead of shipping. It also runs the boot language pick and vite.config.js's
// locale preload script, both ?hl= → stored → browser → en, the latter held to
// the packs locales/i18n.js awaits before mount (bootLocales), and drives
// i18n.js's pack loading (before and after mount) with a fake loader.
//
// Full locales must be covered; beta ones may skip the boot copy by design
// (docs/I18N-PLAN.md) — they resolve to a neighbour or to English at boot.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import fs from 'node:fs';

import {
    LOCALE_CODES,
    FULL_LOCALE_CODES,
    FALLBACK_LOCALE,
    toHtmlLang,
    matchLocale,
} from '../common/locale-registry.js';

// locales/i18n.js picks its language at import, reading window / localStorage /
// navigator; minimal stubs let it load under Node (no Vite glob, so no packs).
let i18nModule = null;
const loadI18n = async () => {
    if (i18nModule) return i18nModule;
    globalThis.window ??= { location: { search: '' } };
    globalThis.localStorage ??= { getItem: () => null };
    i18nModule = await import('../frontend/locales/i18n.js');
    return i18nModule;
};

const indexUrl = new URL('../index.html', import.meta.url);
const html = fs.readFileSync(indexUrl, 'utf8');

// Slice out one `const <name> = { … }` / `= (…) => { … }` literal by brace
// matching and evaluate it. Anchoring on the declaration rather than on line
// numbers keeps unrelated markup edits from moving the target.
const readDeclaration = (name) => {
    const start = html.indexOf(`const ${name} = `);
    assert.notEqual(start, -1, `index.html no longer declares \`${name}\` — update this spec with it`);
    const open = html.indexOf('{', start);
    assert.notEqual(open, -1, `index.html: \`${name}\` has no body`);
    let depth = 0;
    let end = -1;
    for (let i = open; i < html.length; i += 1) {
        if (html[i] === '{') depth += 1;
        else if (html[i] === '}') {
            depth -= 1;
            if (depth === 0) { end = i; break; }
        }
    }
    assert.notEqual(end, -1, `index.html: \`${name}\` is unbalanced`);
    return html.slice(start, end + 1);
};

const evalDeclaration = (name) => {
    const source = readDeclaration(name);
    try {
        return new Function(`${source}; return ${name};`)();
    } catch (err) {
        assert.fail(`index.html: \`${name}\` did not evaluate as plain JS (${err.message})`);
    }
};

const QUIPS = evalDeclaration('QUIPS');
const SLOW_HINTS = evalDeclaration('SLOW_HINTS');

// The boot copy objects, checked by the same rules.
const COPY = [
    { name: 'QUIPS', value: QUIPS },
    { name: 'SLOW_HINTS', value: SLOW_HINTS },
];

describe('index.html boot copy — languages match the registry', () => {
    for (const { name, value } of COPY) {
        it(`${name} keys are all registered locale codes`, () => {
            for (const code of Object.keys(value)) {
                assert.ok(LOCALE_CODES.includes(code),
                    `index.html ${name}: "${code}" is not in common/locale-registry.js — typo, or the locale was never registered`);
            }
        });

        it(`${name} covers every full locale`, () => {
            for (const code of FULL_LOCALE_CODES) {
                assert.ok(code in value,
                    `index.html ${name}: full locale "${code}" has no boot copy — translate it or mark the locale beta`);
            }
        });
    }

    it('QUIPS and SLOW_HINTS cover the same languages', () => {
        // pickLang() picks from QUIPS and then indexes SLOW_HINTS with the
        // result — a language in one object only renders `undefined`.
        assert.deepEqual(Object.keys(QUIPS), Object.keys(SLOW_HINTS),
            'index.html: QUIPS and SLOW_HINTS must list the same locales, in the same order');
    });
});

describe('index.html boot copy — shape holds across languages', () => {
    const referenceQuips = QUIPS[FALLBACK_LOCALE];

    it('en is present and its quip list is non-empty', () => {
        assert.ok(Array.isArray(referenceQuips) && referenceQuips.length > 0,
            'index.html QUIPS.en is the reference list — it must exist and be non-empty');
    });

    for (const [code, quips] of Object.entries(QUIPS)) {
        it(`QUIPS.${code} is a same-length list of non-empty strings`, () => {
            // The rotation shows one quip per tick and holds on the last one,
            // so a short list would end the copy early for that language only.
            assert.ok(Array.isArray(quips), `index.html QUIPS.${code} must be an array`);
            assert.equal(quips.length, referenceQuips.length,
                `index.html QUIPS.${code}: ${quips.length} quips against en's ${referenceQuips.length}`);
            for (const [i, quip] of quips.entries()) {
                assert.ok(typeof quip === 'string' && quip.trim() !== '',
                    `index.html QUIPS.${code}[${i}] is empty`);
            }
        });
    }

    for (const [code, hint] of Object.entries(SLOW_HINTS)) {
        it(`SLOW_HINTS.${code} is one sentence carrying the Lite link`, () => {
            assert.ok(typeof hint === 'string' && hint.trim() !== '',
                `index.html SLOW_HINTS.${code} is empty`);
            const links = hint.match(/<a\s+href="([^"]*)"/g) ?? [];
            assert.equal(links.length, 1,
                `index.html SLOW_HINTS.${code}: expected exactly one link, found ${links.length}`);
            assert.match(hint, /<a\s+href="https:\/\/lite\.ipcheck\.ing\/">/,
                `index.html SLOW_HINTS.${code}: the link must point at IPCheck.ing Lite`);
        });
    }
});

describe('index.html markup — declared languages', () => {
    // The JSON-LD block is the only application/ld+json script in the file.
    const jsonLd = (() => {
        const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
        assert.ok(match, 'index.html no longer carries a JSON-LD block');
        return JSON.parse(match[1]);
    })();

    it('JSON-LD inLanguage lists the full locales, as their htmlLang', () => {
        // full locales only. A beta locale is a partial translation sitting on
        // English copy — declaring it here would claim a translated site that
        // isn't one yet, and it would put index.html back on the critical path
        // of a first translation PR (one JSON + one registry line).
        assert.deepEqual(jsonLd.inLanguage, FULL_LOCALE_CODES.map(toHtmlLang),
            'index.html JSON-LD `inLanguage` must mirror the htmlLang of every FULL locale in '
            + 'common/locale-registry.js, in registry order. A beta locale does not belong here — '
            + "it joins inLanguage in the PR that promotes it to status:'full', together with its boot copy.");
    });

    it('<html lang> ships the fallback locale', () => {
        // Default only — the boot script rewrites it to its pick during
        // parsing, i18n.js to the active locale once the bundle boots.
        const match = html.match(/<html lang="([^"]+)"/);
        assert.ok(match, 'index.html: <html> has no lang attribute');
        assert.equal(match[1], toHtmlLang(FALLBACK_LOCALE));
    });
});

describe('index.html HTML_LANGS — the boot <html lang>', () => {
    // The boot script declares `HTML_LANGS[lang] ?? lang` for the language it
    // picked from QUIPS, before the bundle's i18n.js can.
    const HTML_LANGS = evalDeclaration('HTML_LANGS');

    for (const code of Object.keys(QUIPS)) {
        it(`declares ${code} as its registry htmlLang`, () => {
            assert.equal(HTML_LANGS[code] ?? code, toHtmlLang(code),
                `index.html HTML_LANGS: "${code}" must map to its htmlLang in common/locale-registry.js`);
        });
    }

    it('only lists boot languages whose htmlLang differs from the code', () => {
        for (const [code, htmlLang] of Object.entries(HTML_LANGS)) {
            assert.ok(code in QUIPS, `index.html HTML_LANGS: "${code}" has no boot copy`);
            assert.notEqual(htmlLang, code, `index.html HTML_LANGS: "${code}" maps to itself — drop it`);
        }
    });
});

describe('index.html matchLang — the inline twin of matchLocale', () => {
    // Sentinel. index.html can't import the registry, so its picker repeats
    // matchLocale()'s three steps by hand. Both implementations run against the
    // same tags below; a mismatch means ONE of the two moved:
    //   · common/locale-registry.js → matchLocale()
    //   · index.html → the `matchLang` in the boot-quips <script>
    // Sync whichever one you didn't touch — do not relax this test.
    const matchLang = evalDeclaration('matchLang');

    const CASES = [
        // [tag, codes]
        ['en', LOCALE_CODES],
        ['zh', LOCALE_CODES],
        ['EN-US', LOCALE_CODES],
        ['zh-TW', LOCALE_CODES],
        ['zh-Hans-CN', LOCALE_CODES],
        ['fr-CA', LOCALE_CODES],
        ['de-CH', LOCALE_CODES],
        ['tr', LOCALE_CODES],
        ['', LOCALE_CODES],
        [null, LOCALE_CODES],
        [undefined, LOCALE_CODES],
        // Variant-aware registries — the shapes beta locales will introduce.
        ['zh-TW', ['en', 'zh', 'zh-TW']],
        ['zh-TW', ['en', 'zh']],
        ['zh-CN', ['en', 'zh-TW']],
        ['pt-PT', ['en', 'pt-BR']],
        ['pt', ['en', 'pt-BR']],
        ['pt-AO', ['en', 'pt-PT', 'pt-BR']],
    ];

    for (const [tag, codes] of CASES) {
        it(`resolves ${JSON.stringify(tag)} against [${codes}] the same way`, () => {
            assert.equal(matchLang(tag, codes), matchLocale(tag, codes),
                'index.html `matchLang` and common/locale-registry.js `matchLocale` disagree — sync the two');
        });
    }

    it('only ever returns a code the caller offered', () => {
        for (const tag of ['zh-TW', 'fr-CA', 'de', 'xx-YY']) {
            const picked = matchLang(tag, Object.keys(QUIPS));
            assert.ok(picked === null || picked in QUIPS,
                `index.html matchLang returned "${picked}", which has no boot copy`);
        }
    });
});

describe('index.html pickLang — ?hl= first', () => {
    // Runs the boot pick with `?search`, stored prefs and a browser language.
    const pickLang = ({ search = '', stored = {}, browser } = {}) => new Function('window', 'navigator', [
        readDeclaration('matchLang'),
        `const QUIP_LANGS = ${JSON.stringify(Object.keys(QUIPS))};`,
        readDeclaration('pickLang'),
        'return pickLang();',
    ].join('\n'))({ location: { search }, jnReadPrefs: () => stored }, { language: browser });

    it('takes a matching ?hl= over the stored language', () => {
        assert.equal(pickLang({ search: '?hl=fr', stored: { lang: 'zh' } }), 'fr');
        assert.equal(pickLang({ search: '?hl=zh-tw', stored: { lang: 'en' } }), 'zh-TW');
    });

    it('ignores an ?hl= matching no boot copy', () => {
        assert.equal(pickLang({ search: '?hl=xx', stored: { lang: 'zh' } }), 'zh');
        assert.equal(pickLang({ search: '?hl=xx', stored: { lang: 'auto' }, browser: 'ru-RU' }), 'ru');
    });

    it('falls to the stored language, the browser, then en', () => {
        assert.equal(pickLang({ stored: { lang: 'ru' }, browser: 'fr' }), 'ru');
        assert.equal(pickLang({ stored: { lang: 'auto' }, browser: 'fr-CA' }), 'fr');
        assert.equal(pickLang({}), FALLBACK_LOCALE);
    });
});

describe('vite.config.js locale preload — same packs as i18n.js', () => {
    // The plugin's inline script is a template in vite.config.js; it is built
    // here with fake chunks and run against stubs, returning the preloaded packs.
    const source = fs.readFileSync(new URL('../vite.config.js', import.meta.url), 'utf8');
    const open = 'const preloadScript = (chunks, fullCodes) => `';
    const start = source.indexOf(open);
    assert.notEqual(start, -1, 'vite.config.js no longer declares preloadScript');
    const body = source.slice(start + open.length, source.indexOf('`;', start));
    const build = new Function('chunks', 'fullCodes', 'PREFS_STORAGE_KEY', `return \`${body}\`;`);
    const chunks = Object.fromEntries(LOCALE_CODES.map((code) => [code, `/${code}.js`]));
    const KEY = 'prefs-key';

    const preloads = ({ search = '', stored, browser, fullCodes = FULL_LOCALE_CODES } = {}) => {
        const links = [];
        const localStorage = { getItem: (key) => (key === KEY && stored ? JSON.stringify(stored) : null) };
        const document = { createElement: () => ({}), head: { appendChild: (link) => links.push(link.href) } };
        new Function('location', 'localStorage', 'navigator', 'document', build(chunks, fullCodes, KEY))(
            { search }, localStorage, { language: browser }, document);
        return links;
    };

    it('takes a matching ?hl= over the stored language', () => {
        assert.deepEqual(preloads({ search: '?hl=zh-TW', stored: { lang: 'fr' } }), ['/zh-TW.js']);
    });

    it('ignores an ?hl= matching no pack', () => {
        assert.deepEqual(preloads({ search: '?hl=xx', stored: { lang: 'fr' } }), ['/fr.js']);
    });

    it('falls to the stored language, the browser, then en', () => {
        assert.deepEqual(preloads({ stored: { lang: 'ru' }, browser: 'fr' }), ['/ru.js']);
        assert.deepEqual(preloads({ stored: { lang: 'auto' }, browser: 'pt-PT' }), ['/pt-BR.js']);
        assert.deepEqual(preloads({}), ['/en.js']);
    });

    it('preloads a beta locale\'s whole fallback chain', () => {
        const fullCodes = FULL_LOCALE_CODES.filter((code) => code !== 'zh-TW' && code !== 'fr');
        assert.deepEqual(preloads({ search: '?hl=zh-TW', fullCodes }), ['/zh-TW.js', '/zh.js', '/en.js']);
        assert.deepEqual(preloads({ search: '?hl=fr', fullCodes }), ['/fr.js', '/en.js']);
    });

    it('preloads exactly what bootLocales() awaits, full or beta', async () => {
        const { bootLocales } = await loadI18n();
        const fullSets = [FULL_LOCALE_CODES, [FALLBACK_LOCALE], []];
        for (const fullCodes of fullSets) {
            for (const code of LOCALE_CODES) {
                assert.deepEqual(preloads({ search: `?hl=${code}`, fullCodes }),
                    bootLocales(code, fullCodes).map((c) => `/${c}.js`),
                    `vite.config.js preloadScript and locales/i18n.js bootLocales disagree on ${code} `
                    + `(full: [${fullCodes}]) — sync the two`);
            }
        }
    });
});

describe('locales/i18n.js bootLocales — what mount awaits', () => {
    it('a full locale awaits only its own pack', async () => {
        const { bootLocales } = await loadI18n();
        assert.deepEqual(bootLocales('zh-TW', ['en', 'zh', 'zh-TW']), ['zh-TW']);
        assert.deepEqual(bootLocales('fr', ['en', 'fr']), ['fr']);
    });

    it('en awaits only en', async () => {
        const { bootLocales } = await loadI18n();
        assert.deepEqual(bootLocales('en'), ['en']);
        assert.deepEqual(bootLocales('en', ['en']), ['en']);
    });

    it('a beta locale awaits its whole fallback chain', async () => {
        const { bootLocales } = await loadI18n();
        assert.deepEqual(bootLocales('zh-TW', ['en']), ['zh-TW', 'zh', 'en']);
        assert.deepEqual(bootLocales('pt-BR', ['en']), ['pt-BR', 'en']);
    });

    it('every registered full locale awaits only itself by default', async () => {
        const { bootLocales } = await loadI18n();
        for (const code of FULL_LOCALE_CODES) assert.deepEqual(bootLocales(code), [code]);
    });
});

describe('locales/i18n.js loadBootPacks / loadChainPacks — what loads when', () => {
    const CHAIN = ['zh-TW', 'zh', 'en'];

    // A fake pack loader: records each request, fails the `failing` codes.
    const fakePacks = ({ failing = [], preloaded = [] } = {}) => {
        const loaded = new Set(preloaded);
        const calls = [];
        const loadOne = async (code) => {
            calls.push(code);
            await Promise.resolve();
            if (failing.includes(code)) throw new Error(`pack ${code} unreachable`);
            loaded.add(code);
        };
        return { calls, loaded, loadOne, isLoaded: (code) => loaded.has(code) };
    };

    it('a full locale whose pack loads waits for nothing else', async () => {
        const { loadBootPacks } = await loadI18n();
        const packs = fakePacks();
        await loadBootPacks({ active: 'zh-TW', fullCodes: ['en', 'zh', 'zh-TW'], chain: CHAIN, ...packs });
        assert.deepEqual(packs.calls, ['zh-TW']);
        assert.deepEqual([...packs.loaded], ['zh-TW']);
    });

    it('a full locale whose pack fails waits for its whole chain', async () => {
        const { loadBootPacks } = await loadI18n();
        const packs = fakePacks({ failing: ['zh-TW'] });
        await loadBootPacks({ active: 'zh-TW', fullCodes: ['en', 'zh', 'zh-TW'], chain: CHAIN, ...packs });
        assert.deepEqual(packs.calls, ['zh-TW', 'zh-TW', 'zh', 'en']);
        assert.deepEqual([...packs.loaded].sort(), ['en', 'zh']);
    });

    it('a beta locale waits for its whole chain, each pack once', async () => {
        const { loadBootPacks } = await loadI18n();
        const packs = fakePacks();
        await loadBootPacks({ active: 'zh-TW', fullCodes: ['en'], chain: CHAIN, ...packs });
        assert.deepEqual(packs.calls, CHAIN);
        assert.deepEqual([...packs.loaded].sort(), ['en', 'zh', 'zh-TW']);
    });

    it('loadChainPacks fills in the rest of the chain, never a loaded pack', async () => {
        const { loadChainPacks } = await loadI18n();
        const packs = fakePacks({ preloaded: ['zh-TW'] });
        await loadChainPacks({ chain: CHAIN, ...packs });
        assert.deepEqual(packs.calls, ['zh', 'en']);
        await loadChainPacks({ chain: CHAIN, ...packs });
        assert.deepEqual(packs.calls, ['zh', 'en']);
        assert.deepEqual([...packs.loaded].sort(), ['en', 'zh', 'zh-TW']);
    });
});
