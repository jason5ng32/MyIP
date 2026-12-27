# Translating MyIP

MyIP (demo website: [IPCheck.ing](https://ipcheck.ing)) ships its UI in English, 简体中文, 繁體中文,
Français, Русский and Português (Brasil). You do not need to know Vue to translate it: a
language is a set of JSON files plus one registry line.

Improvements to those six languages are welcome at any size. A **new** language is merged
only when it is **complete** and **reviewed by a native speaker**; a partial pack is not
merged. [What a new language needs](#what-a-new-language-needs) has the details.

General contribution rules (fork, branch from `dev`, `pnpm check` before you open the PR)
live in [CONTRIBUTING.md](CONTRIBUTING.md).

## Which languages we take

**Spanish, German and Japanese — no others for now.** Every pack has to follow every UI
change — the English pack grew by roughly 45% over two months in 2026, and each shipped
language followed in the same commits — and each language is one more variant of the docs
site to look after. So a language opens only once it has a meaningful share of
IPCheck.ing's visitors. The open **Translations wanted** issue is the current list; a pack
for a language that isn't on it won't be merged, however good it is. Right-to-left
languages also need layout work the app doesn't have yet.

If your language isn't on the list, a README translation is welcome in any language — that
is a single file and costs nothing to keep (see CONTRIBUTING.md).

## What a new language needs

A pull request for a new language is merged when all of these hold:

- **It is complete.** Every file in [Where the copy lives](#where-the-copy-lives) is
  translated in full, and the registry line says `status: 'full'`. That status makes
  `pnpm test` fail on any gap, so green means complete.
- **A native speaker has reviewed it.** Someone other than the author, who speaks the
  language natively, reads the translation and approves the pull request on GitHub. This
  holds however the translation was drafted.
- **`pnpm check` is green** on the current `dev`.

A partial pack is not merged, and neither is one no native speaker has read. Take as long
as you need in your fork: the scaffold registers the language as `beta`, which runs the app
on a half-done pack, and `pnpm i18n-sync` keeps the pack aligned as English moves. Open the
pull request once the language is finished.

---

## Starting a language

```bash
pnpm i18n-new es      # your language's code — see "Naming the code" below
```

That writes the two files a language starts from and tells you what to do next:

1. **`frontend/locales/<code>.json`** — every key `en.json` has, every value `""`.
2. **One line in `common/locale-registry.js`** with `status: 'beta'`. Read it over — the
   script guesses `nativeName`, `flag` and `apiTag` and can be wrong.

No backend change, no build config, no component edits. Everything else — the language
picker, `<html lang>`, the fallback chain, lazy-loading your pack — is derived from that
registry line.

**While you work, leave the keys you haven't reached in place with their `""`.** Deleting
them fails the gate, and `pnpm i18n-status` counts what's left from them.

## Where the copy lives

| File | What it is |
|---|---|
| `frontend/locales/<code>.json` | The main pack — every string in the app UI (~2,000 keys) |
| `frontend/locales/privacy/<code>.json` | Privacy policy copy (~60 keys) |
| `frontend/locales/security-checklist/<code>.json` | The Cybersecurity Checklist dataset (~1,080 keys, 258 items) |
| `frontend/locales/cyber-atlas/<code>.json` | The Cyber Archetype Atlas copy (~200 keys, 16 archetypes) |
| `frontend/data/changelog.json` | Release history, one string per language per entry (200+ entries) |
| `index.html` | The loading screen shown before the app starts: `QUIPS`, `SLOW_HINTS`, and the JSON-LD `inLanguage` list |

A new language needs all of them. `en.json` is the reference: a translation may lag behind
English, never contradict it.

**The three dataset files are whole or absent, even while you work.** Unlike the main pack,
they load as one file each with no per-key fallback inside, so a half-finished one renders
a half-English page. The gate rejects a `""` in any of them. Scaffold them the same way you
scaffolded the main pack:

```bash
pnpm i18n-new es --privacy --checklist --atlas    # any combination of flags
```

They need the language registered already (the plain `pnpm i18n-new <code>` run). The
checklist skeleton keeps `slug` and `priority` filled in — those are data, not copy. Until
every other value is filled in, `pnpm test` stays red: finish a file before you commit it.

**The changelog** takes one more key per entry: add `"<code>": "…"` beside the other
languages in each entry's `change`.

**`index.html`** runs before the app and its bundle exist, so it carries its own strings:
add your code to `QUIPS` and `SLOW_HINTS`, and your `htmlLang` to `inLanguage`, in registry
order.

## The registry line

`pnpm i18n-new` writes this for you; this is what to check it against.

`common/locale-registry.js`:

```js
{ code: 'es', nativeName: 'Español', flag: 'es', apiTag: 'es', htmlLang: 'es', status: 'beta' },
```

| Column | What to put in it |
|---|---|
| `code` | The UI code **and** your JSON file name. See the naming rule below. |
| `nativeName` | The language's name as its own speakers write it (`Français`, not `French`). |
| `flag` | A lowercase two-letter [circle-flags](https://github.com/HatScripts/circle-flags) code for the picker icon. |
| `apiTag` | The tag sent to upstream data sources. See below. |
| `htmlLang` | The BCP-47 tag written to `<html lang>`. Be precise where script matters: `zh` declares `zh-CN` so Han glyphs stay Simplified on Japanese systems. |
| `status` | `'beta'` while you work, `'full'` in the pull request — see [What a new language needs](#what-a-new-language-needs). |

Registry order is also the order the language picker renders, so add your entry where it
reads best rather than always at the end.

### Naming the code

- The **default variant of a language uses the bare code**: `zh` is Simplified Chinese,
  `pt` would be European Portuguese.
- **Variants that arrive later use the full region code**: `zh-TW`, `pt-BR`, `es-MX`.
- If you are translating a variant whose base language is already registered, use the
  region code — your pack then inherits the base as a fallback (see below).

### Picking `apiTag`

Geographic names (city, region names) come from upstream IP databases, which localize into
a fixed set of tags: `en`, `de`, `es`, `fr`, `ja`, `pt-BR`, `ru`, `zh-CN`. Put the closest
one of those in `apiTag`. If none is close, just repeat your own code — place names will
render in English, which is expected and not a bug.

Country names are unaffected: they come from the browser's own `Intl` data and localize
automatically for any language. Dates and times do too.

## What users see for keys you haven't translated

An untranslated string — `""` or a key that isn't there — walks a chain: **your locale →
its base language (if registered) → English**.

- `fr` → `en`
- `zh-TW` → `zh` → `en`

It applies per key in the main pack and per entry in the changelog; the privacy copy and
the checklist walk the same chain, but a whole file at a time. The app never renders a blank
or a raw key path, and it logs no warnings — an incomplete beta pack is a supported state
while you work, not an error.

In the language picker, a `beta` language carries a small **Beta** badge (deliberately the
English word, in every language).

## Checking your work locally

```bash
pnpm install
pnpm test          # the hard gate — must be green
pnpm i18n-status   # progress report — never fails, just tells you where you are
pnpm dev           # then pick your language in Preferences
```

`?hl=<code>` also selects a language for that visit, over the one saved in Preferences; a
code matching no pack is ignored.

### What `pnpm test` enforces

`tests/locale-packs.test.js` is the gate. Against English, your pack must:

- **Have exactly English's keys** — no more (a typo'd path is the usual cause), no fewer
  (`pnpm i18n-sync` re-adds any you dropped). Untranslated ones stay as `""`.
- **Use no placeholder English doesn't provide.** `{count}`, `{name}` and friends must be a
  subset of what the English string uses; keep them spelled exactly as-is, and move them
  around the sentence as your grammar needs. Empty values are skipped, naturally.
- **Keep `slug` and `priority` untranslated** in the security checklist — those are data
  (URLs and badge colors), not copy.
- **Contain no `""` in the three dataset files.** They are finished or absent; only the main
  pack may carry untranslated values.
- **Translate everything, if the language is `full`.** A `""` left in a `full` locale's main
  pack fails the build, and all four files have to be there. `beta` locales are free to
  leave as many `""` as they like — in the main pack.

`tests/locale-registry.test.js` checks your registry line's shape; for a `full` language,
`tests/changelog.test.js` requires every changelog entry and `tests/index-html-i18n.test.js`
the `index.html` copy.

### What `pnpm i18n-status` shows

Per language and per dataset: percentage translated, and the next keys to do. It also
counts values that are byte-identical to English — sometimes right (`MTR`, product names),
sometimes a copy-paste that never got translated.

```bash
pnpm i18n-status --locale pt-BR --limit 30
```

### When English changes under you

New keys appear in `en.json` all the time. Realign every pack with one command:

```bash
pnpm i18n-sync
```

It adds English's new keys to your main pack as `""`, drops the ones English no longer has,
and puts everything back in English's order. Run it whenever `pnpm test` says keys are
missing, and after a rebase. It never overwrites a translation.

For the three dataset files it only *reports* what moved — writing `""` into them would
fail the gate on your behalf. Translate the new keys.

## Improving an existing language

Fixes and better phrasings for `en` / `zh` / `zh-TW` / `fr` / `ru` / `pt-BR` are welcome at
any size — edit the JSON and open the PR. Two things to keep in mind:

- Prefer natural phrasing over literal translation; this is a networking tool, and the
  jargon most users know is often the English term.
- Free-form input fields are `autocomplete`-hardened, and their placeholder copy avoids the
  words "address / 地址 / adresse / adresi" on purpose — iOS QuickType keys on them and
  offers to autofill a postal address into an IP field. When translating a placeholder,
  pick a wording that avoids your language's equivalent word too.

## Known limits

Things that will look "untranslated" no matter how complete your pack is. None of them are
bugs, and none of them block a PR:

- **Place names** (city, region) come from upstream IP databases and only exist in `de`,
  `en`, `es`, `fr`, `ja`, `pt-BR`, `ru`, `zh-CN`. Other languages get English place names
  next to a fully translated UI.
- **Some tool output is upstream data**, not UI copy: Whois records, DNS answers, ASN
  organization names, service-status incident text. Those arrive in whatever language the
  source publishes.
- **The backend needs no change for a new language** — it resolves whatever tag the UI
  sends onto the closest one its data sources actually have, so a translation PR never
  touches back-end code.
- **Documentation** at [docs.ipcheck.ing](https://docs.ipcheck.ing) and the README
  translations are separate efforts — see CONTRIBUTING.md for README translations.

## Questions

Open an issue. If you're working on one of the listed languages, say so on the
**Translations wanted** issue — others can then join you instead of starting over.
