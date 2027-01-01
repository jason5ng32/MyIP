# frontend/AGENTS.md

Conventions specific to the Vue 3 SPA under `frontend/`. Universal rules
(language, i18n, commits, testing) live in ../AGENTS.md.

## Overview

Vue 3 `<script setup>` + Pinia + vue-router (HTML5 history) + Tailwind CSS v4
over copied-in shadcn-vue primitives. No TypeScript, no `dark:` dual pairs.

## Layout

```
frontend/
├── App.vue / main.js / store.js / router/ / locales/ / style/style.css
├── firebase-init.js ← env-gated lazy Firebase Auth (boot path: utils/auth-hint.js;
│                      PWA / blocked-popup redirect sign-in: utils/auth-redirect.js)
├── sentry-init.js   ← env-gated Sentry (see "Error monitoring")
├── data/            ← static config (tools registry drives pages+cards+nav)
├── lib/ · utils/ · composables/  ← see "Helper placement"
└── components/      ← sections + ip-infos/ speedtest/ advanced-tools/ report/ widgets/ svgicons/ festival/ ui/
```

Every file opens with a header comment stating its purpose — read those.

## Conventions

- **Composition API** everywhere; no Options API. Alias `@` → `frontend/`.
- **Shared-with-backend helpers live in `common/`**, re-exported through a thin
  `utils/` bridge so consumers keep `@/utils/...` imports (`utils/ip/valid-ip.js`,
  `utils/country-name.js`); a bridge only re-exports. Report code lists and
  their labels: `utils/codes/` (`ip.js` → `ip-labels.js`). Import direction:
  root AGENTS.md "Dependency direction".
- **Helper placement:** Vue reactivity / lifecycle → `composables/` (`useXxx`);
  otherwise `utils/` (never `use-` prefixed). `lib/` stays shadcn-only. A pure
  function next to a composable exports from that composable's file.
- **Inside `utils/`:** app-wide plumbing at its root; IP / ASN data shaping
  and validation → `ip/` (the IP card's scenario friction included); the
  report pipeline → `report/` (section titles: `report-sections.js`); the pure
  layer of one feature (a tool, a section, Pulse) → `features/`; per-source
  probe modules keep their own dirs (`getips/`, `dnsleaks/`, `persona/`).
- **IP card extended fields:** a geo source's answer may carry an `extended`
  block (`common/ip-extended.js`, bridged by `utils/ip/ip-extended.js`);
  `utils/ip/transform-ip-data.js` maps it to card fields and the advanced
  block renders by field presence: line type, anonymizer and abuse verdicts
  (a plain `detected` / `none` from the other sources), a source's own
  `metrics` as plain-text cells, never the quality score. A gated card
  carries only `extendedGate`.
- **Data-source sentence:** `IpSourceBlock.vue`, inline after the IP section's
  notes (`IpInfos.vue`; hidden with them in simple mode): the source that
  answered a card, else the effective one (`?ipdb=`, else Preferences;
  `answeringSource` → its `data/ip-databases.js` row, the name linking `attribution.url`), the
  `{source}` slot of `ipInfos.sourceFields.sentence`; the sentence names the
  picker by its Preferences label (`nav.preferences.ipDB`). Cards carry no geo-source row;
  `geoSourceId` stays for the sentence, the cache and Snapshots.

### Achievements are event-driven

Components never touch achievements — they emit domain events unconditionally
(`emitAppEvent('speedtest:finished', {…})`); `data/achievement-rules.js` maps
events → slugs, `composables/use-achievement-engine.js` owns all guards (rules
wait for the remote snapshot; pre-sync hits parked). The snapshot comes from
user storage (`GET /api/achievements`, loaded and unlocked through
`PUT /api/achievements` by `User.vue`); its `totalUses` feeds
`user:info-loaded`. Achievements need `store.achievementsAvailable` (sign-in +
`userStorage`); the user level and the usage dialog need `store.usageAvailable`
(sign-in + `ipChecking`, `/api/usage`) — each works, or is absent,
without the other. The account dialog's Benefits list is a registry
(`data/user-benefits.js`: groups → tiers → items, each with its own gate),
resolved by `utils/features/user-benefits.js`; the dialog and its menu entry
exist when sign-in adds something (achievements, account sync or usage), the
IPCheck.ing usage tab only with `usageAvailable`. New achievement = a name in `common/codes/achievements.js`
+ its `public/achievements/<lowercased name>.webp` + rule + (only if no
suitable event exists) a new event. The shareable report
rides the same bus: `<domain>:finished` → `use-report-collector.js` →
`utils/report/report-builders.js` → sections whitelisted by `common/report-schema.js`.
New reportable test = event + builder + schema entry in one change; new result
semantics = a code in `common/codes/<domain>.js`, which builder whitelist and
schema enum both import (builders fail soft, fixtures are frozen: drift =
quietly missing fields); its label goes in the domain's one code → key map
(`utils/codes/<domain>-labels.js`), shared by the live view, the report page
and the Snapshots diff. Report links are public: the builder, not the
renderer, drops visitor-supplied data (Persona Check: id / axis / verdict,
never `detail`; Invisibility: key + flag). A `localOnly` schema field
(scenario friction) is Snapshots-only: the share validator rejects it and
`buildShareReport` strips it.

### Commands are the imperative twin of events

`utils/app-commands.js`: events say "this happened"; a command says "do this" —
one owner (`use-app-command.js`, scope-bound, setup-time), and
`dispatchAppCommand` resolves with its result. Payload = one plain JSON object
shaped at registration; rejections are `appCommandError(code, message)` with
reserved `auth` / `quota` / `input` (the bus adds `unavailable` / `timeout`).
HTTP failures from the deep tools carry the same `auth` / `quota` codes
(`utils/codes/service-errors.js`), set on the error by `authenticatedFetch`.
Cross-component triggers use the bus, never template refs (refs stay for UI
chrome); tools register at setup, callers `waitForAppCommand` first.

### Advanced Tools are pages, kept alive

- Every tool is a page at `/tools/:slug` (`ToolPage.vue` over `data/tools.js`),
  and every opener routes there: cards are real `<a href>` (a plain click
  `router.push`es, modified clicks stay the browser's), Nav, shortcuts
  (`Advanced.vue`'s exposed `openTool`), in-app links. `/?tool=<slug>` is only
  a replace-redirect in the router's `beforeEach` (`utils/legacy-tool-link.js`).
- Gates (`requiresAccount`, `requiresConfig: '<key>'` or an array of keys,
  all required, e.g. `asn` → `cloudFlare`, the deep tools → `ipChecking` +
  account, Invisibility / Enhanced DNS Leak also their probe endpoint) decide
  listing only, via `isToolAvailable()` / `listedTools()` over the store's
  `capabilities` (configs + `accounts` + the build-time probe facts of
  `utils/probe-endpoints.js`; card grid, Nav, shortcuts); a `/tools/:slug`
  link is never gated. `quotaKey` on a tool or an IP source names its metered
  feature in the quota snapshot (`store.quotaExceeded(key)`, the usage
  dialog); the metered feature names live only there, never as literals.
  Features gate on capabilities; `isUpstreamSite()` is the only
  identity check (the footer credit line, the IP probes' JSON endpoint).
- `App.vue` keeps Home and `ToolPage` alive (`KeepAlive`); `ToolPage` keeps up
  to 8 tools alive per slug, dropped on sign-out / account switch
  (`utils/tool-cache.js`). Back / forward is plain history; the breadcrumb's
  Home steps back when the previous entry is Home (`utils/back-target.js`), so
  Home returns as left, scroll included.
- A cached page never unmounts, so whatever acts on the route, the document
  head, window events or the store's one-shot triggers gates on
  `use-route-active.js` (`useRouteActive` / `useActiveValue` /
  `useActiveEventListener`), not on mount / unmount. Overlays on a page being
  left are closed by `use-overlay-shortcuts.js` — their portal would outlive it;
  App.vue's own (store `openSheet`, the `User` dialog) close on a path change.
- Homepage state reaches a tool page through the store, the app-events
  collectors and the command bus: a cached Home keeps its commands registered,
  so a caller dispatches in place and goes home first only when
  `hasAppCommand()` says Home never mounted (Snapshot History's save; the
  homepage tests a tool depends on: `use-home-tests.js` over
  `utils/home-tests.js`). That trip listens for the `*:finished` events of
  what Home's initial load runs (ipinfo, the `autoRun*` sections) instead of
  dispatching them, then returns to the origin's fullPath while still on
  Home — a history step when it is the previous entry
  (`resolveReturnTarget`); a toast names the tool until it ends.

### ASN Profile

- One `/api/asn-profile` request, one loading state, then the whole page; a
  section (reputation included — no capability check) renders only
  when its `status` is `ok`. `ASNConnectivity.vue` gets `:bordered="false"`
  (the card draws the border) and keeps its expand-to-drawer; its defaults
  keep IPCard / QueryIP unchanged.
- Declared upstreams (ASPA) show on this page only: a muted check on the
  declared badges plus the block under the neighbour lists (`aspaView`), which
  states what is declared and observed, never a verdict on a difference. The
  IP card's graph carries no ASPA mark.
- `peeringdb` is operator self-reporting: vocabularies → locale keys
  (`PEERING_ENUMS`), names / cities as written. `ASN_PROFILE_TIMEOUT_MS` stays
  above the largest backend section deadline (tested).
- ASN Info's footer links `/tools/asn?q=AS<n>` (hidden when gated off); in
  QueryIP it emits `open-tool` via IpDetailPanel so the dialog closes first.
  The dialog is `widgets/QueryIPDialog.vue` (v-model `open`, optional `ip` to
  run): Home's FAB and tool pages (Bulk IP Lookup) each mount their own.

### Bulk IP Lookup

Rows live in localStorage (`use-bulk-lookup.js`), geography from
`/api/bulk-lookup` only: a run is split into requests of `BULK_LOOKUP_MAX_IPS`
(`common/bulk-lookup-limits.js`), stored as each lands, the rest parked in
`paused` when a later one fails (Continue sends only those). Overview and
Clear all cover the whole list; the toolbar under them scopes both tabs
(`scopedRows`): search with `country:` / `asn:` / `block:` tokens, batch,
starred. Analysis entries toggle those tokens (`toggleQueryPick`), never a tab
switch. Anything per IP stays single-IP: a row opens the QueryIP dialog or
links to the Blocklist tool — no bulk path to the IPCheck.ing API.

### Cyber Atlas

The Cyber Archetype Atlas (slug `cyberatlas`; code says `cyber-atlas` for
the feature, `archetype` for one of the sixteen types).
`data/cyber-atlas.js` is the registry: axes, clans, the sixteen archetypes
and the closed signal id list (`ATLAS_SIGNAL_IDS`). The pure layer is
`utils/features/cyber-atlas/` (probes, place, scorer, then the visuals),
driven by `use-cyber-atlas.js`: persona snapshots (the missing homepage
tests run through `use-home-tests.js`), the report collector's IP section
for anonymity codes, the Cloudflare trace and local probes. A signal weighs
in only when its input exists (anonymity codes only from sources with an
anonymizer verdict; a probe that cannot measure answers null, never a
"standard" reading). New signal = an id in the registry + its probe /
scorer branch + a label in every `locales/cyber-atlas/` pack + spec. Its
copy is that standalone pack, loaded by the page; `?q=` opens an archetype.
Illustrations are static WebP files, `public/cyber-atlas/<code>.webp`.
With `userStorage`, a reveal reports its code to `/api/cyberatlas/tally`
(`use-cyber-atlas-tally.js`; each code once per browser per 24 hours,
`tally-reports.js`, a failed report giving its claim back), and the stage
and the poster show its rarity (the smoothed share of results, `rarity.js`,
every archetype starting at 1 / 16).

### Snapshots

Browser-local, per-visit homepage records (never synced):
`use-snapshot-recorder.js` consumes `<domain>:finished` through the report
builders; `utils/features/snapshots.js` owns storage, retention and schema
validation. Read `snapshotsAuto` through
`snapshotsAutoMode()`; smart-mode rules live in `snapshot-trigger.js`.
Later results update only this visit's automatic snapshot; visits never
merge. Manual saves (`use-snapshot-save.js`) are frozen copies; pinned
snapshots (`kept`) are exempt from retention. Every creation emits
`snapshot:created`. Two toasts, both App.vue-level `once` requests gated on
`snapshotsNotifyOn()` (off with recording off): the intro
(`use-snapshot-intro.js`, after the recorder) — no snapshot at entry and
this load records one automatically into localStorage → a View toast at
15 s; and the change notice: the
recorder emits `snapshot:changed` when this visit's snapshot differs from
the previous one in what both carry (`notableChanges`, stricter than the
smart trigger: no new section / target / field; WebRTC going dark counts;
an IP card answered by another geo source — its local-only `geoSource` —
compares its IP alone, and the diff names both sources);
`use-snapshot-notice.js` queues it, waiting for 35 s or the Speed Test
section (away from the IP cards' actions). Schema changes can invalidate
stored data.

`advanced-tools/Snapshots.vue` owns list + detail and URL selection (`q` / `vs`).
`SnapshotList.vue` is a desktop column / mobile Sheet: static pinned markers,
text Compare actions; pinning only in the detail panel.
`snapshot-diff.js` aligns by stable item id, never position or IP source;
numbers compare as displayed. `snapshot-diff-format.js` → `SnapshotDiff*.vue`
renders factual −/+ differences, never leak / safe / better / worse verdicts
or summary chips. Use `--diff-removed` / `--diff-added` and their `-strong`
variants only here; measurement drift folds while hidden. Keep this pipeline
separate from Share Report and `Report*.vue`.

### Account sync

Four collections sync, `preferences` (`SYNCED_PREFERENCE_KEYS`),
`connectivity` (one item per list, the lists' order, the default list id),
`checklist` (Security Checklist progress: one item per marked slug, unset =
tombstone; `store.checklistProgress` over `utils/features/checklist-progress.js`)
and `speedtest` (the two size preferences, outside `SYNCED_PREFERENCE_KEYS`; no
Preferences control, the homepage selects save them); IPs, snapshots and test
results never do. The account chooses which, all of them until the user turns
one off in Preferences: `GET / PUT /api/sync` (`store.syncSettings`, cached per
user so a load starts before the fetch; with no cache nothing runs until the
answer; turning one off deletes its rows there). `use-account-sync.js` (App.vue) runs one engine
(`utils/features/account-sync.js`) over four store adapters
(`utils/features/preferences-sync.js` and the checklist's; the store stays the
only writer).
Per enabled collection: signed out, the data is the device's (no record);
signed in, the account's — the first pull adopts (an empty account takes the
device's data, else the account replaces it), then edits stamp by hash and
merge per item: a list deleted syncs as a tombstone (never Mine), lists the
`order` item lacks follow it by id. Turned off (here, or a 409 `sync_off`) → record dropped, data
kept. The popup sign-in awaits `syncBeforeReload`; sign-out flushes, clears
enabled collections and reloads; a boot that finds the session ended clears
too. Preferences edits the choice at once through
`widgets/SyncChoiceControls.vue` (`applySyncToggle`).
Every preference edit goes through `store.editPreferences`
(`updatePreference`; list ops through `editConnectivityLists`), every
checklist mark through `store.editChecklist` (`setChecklistMark`,
`resetChecklist`): each lands on what localStorage holds at that moment, so
another tab's save survives; no tab ever reacts to another (no `storage`
listener). A size arriving mid-run waits for the speed test to end.

### Global URL parameters override preferences

`data/url-params.js` lists every global query parameter (`override` / `dev`
`?festival=` / `legacy` `/?tool=` / `ui` `?about=`); `tests/url-params.test.js`
fails on a read it lacks. Page inputs (`q`, `vs`) stay per tool, never registered.
`?about=<tab>` opens the Footer's About sheet on that tab and follows it
while open (`router.replace`; closing drops it): `use-about-link.js`, only
on the page on screen; a value naming no tab is stripped in `beforeEach`
(`utils/about-link.js`).
Overrides — `?hl=` → `lang`, `?theme=`, `?ipdb=<slug>` (the
`data/ip-databases.js` row's backend route key) → `ipGeoSource`, `?probes=`
→ `ipCardsToShow` — are parsed by `utils/url-overrides.js` (invalid =
ignored) into `store.preferenceOverrides` once per page load: URL > stored >
default, in memory only, never persisted or synced, surviving in-app
navigation. Behavior reads `store.effectivePreferences` (an override naming
a disabled source yields to the stored one); `userPreferences` stays the
persisted layer. A user edit of the key (`editPreferences`) drops the
override and `use-url-overrides.js` strips the parameter; sync pulls and the
configs migration never do. Preferences notes each override in effect.
`index.html` (theme seeding, boot language) and `vite.config.js` (locale
preload) read `hl` / `theme` by hand, held in step by tests.

### Overlays take no keyboard shortcuts

One dispatcher (`utils/shortcut.js`) over the map `use-shortcuts.js` registers
(home route only; Home clears it when left; `registerShortcuts()` replaces it),
suspended while an overlay is open — keyed off form: the `ui/` roots `Dialog` /
`Sheet` / `Drawer` call `use-overlay-shortcuts.js`, so anything built on them
inherits it; overlays nest; Esc and native scrolling still work.

### Error monitoring (Sentry) is env-gated and invisible to app code

No `VITE_SENTRY_DSN_FRONTEND`, or a DEV build → no Sentry loaded (gated dynamic
import, like `firebase-init.js`; all config in `sentry-init.js`). **Never import
`@sentry/vue` in app code. Explicit signals go through the app-events bus**:
`ip-source:exhausted` (a card's whole source chain failed), only when another
card resolved a valid IP of that version. Traps: `console.error` is captured,
fingerprinted on its first argument — name the failure there; `utils/getips/`
failures stay `console.warn`. Replay shows page text unmasked by design (input
masked; in the privacy policy). Extension noise is dropped (`utils/extension-noise.js`:
extension-scheme `denyUrls` + unhandled rejections through an extension frame).
An error whose stack has no frame of ours is sent with the tag
`third_party_code: true` (`utils/third-party-errors.js`), never by a list of
names: `vite.config.js` stamps a key into every chunk, only in builds that
upload source maps, and the tagging is compiled in only there. `index.html`'s
inline scripts carry no key (tagged); an event without frames gets no tag.
No backend 5xx capture; envelopes: `/api/monitoring`.

## UI system

**shadcn-vue first:** `components/ui/`, then the shadcn-vue docs; hand-rolled
Tailwind only when neither fits. Keep on upstream syncs: `Spinner` +
`ToolLoadingSkeleton`, `toggle` / `toggle-group`'s `primary` pressed pair,
`pagination`'s `max-sm:hidden` labels (upstream `hidden sm:block`), the
overlay roots' shortcut suspension, `select`'s trigger geometry (`py-1` + flex
value span, not `-webkit-box` — Safari shifts it ~2px). CLI trap: `shadcn-vue
add` here writes `import { cn } from "cn"` and installs the unrelated `cn`
package — drop the dependency, import from `@/lib/utils`.

### Design tokens

`style/style.css`: `--info` (waiting) · `--success` (ok-fast) · `--warning`
(ok-slow; `/50` for ok-mild) · `--action` (run), each with `-foreground`; semantic tokens only,
never `dark:` pairs. Button adds `action` / `success`; Badge adds `success`,
hover disabled (wrap it to interact). FAB colors: `action` trigger, `default`
stateless panel, `success` protective state on, `secondary` dock; ≤ 2 accents.

### Festival theme rides the Pulse festivals, chrome only

With build-time `VITE_FESTIVAL_SKINS="true"`, a Pulse festival in its window
(`data/pulse-statuses.js`; overlap → the most recently opened festival that
has a skin folder, else the most recently opened) dresses the site's chrome
and nothing else: the Pulse entry shows its emoji instead of the globe, and
its folder `components/festival/<festival id>/`, when it exists, supplies all
three parts (a skin is all-or-nothing; without the folder the festival is
emoji-only): lazy `Logo.vue` (over the brand icon, in its viewBox), `NavTrim.vue` (hangs
below the Nav: corners + sparse hanging pieces, never full-width; not on
`isMobile`, where it covers the breadcrumb) and
`FooterTrim.vue` (a full-width garland in the footer's top padding, drawn
per scallop through `components/festival/Garland.vue`; traits cycle over
coprime-length lists so no repeat shows). No page effects, no token / color
changes, no new copy. New skin = that folder (tested against the festival
ids). `?festival=<id>` previews in DEV only, the Pulse panel's composer chip
and description included.

### Status tones

Every "business state → color" mapping goes through `use-status-tone.js`
(`wait` / `active` / `ok-fast` / `ok-mild` / `ok-slow` / `fail`), normally via `ipFieldTone()`.

### Canonical patterns — copy the named exemplar, don't re-invent

- **Trigger button** — `variant="action"` + `<Spinner v-if />` + `:disabled` (QueryIP, Whois).
- **Input + icon trigger** — flex row, compact icon Button, no text label,
  named by `:aria-label` (QueryIP).
- **AutoFill-proof inputs** — all six on every free-form Input: `autocomplete`
  / `autocorrect` / `autocapitalize="off"`, `spellcheck="false"`,
  `data-1p-ignore`, `data-lpignore="true"`; placeholders avoid "address / 地址
  / adresse / adresi" (iOS QuickType keys on the word).
- **Status card** — `keyboard-shortcut-card` (J/K target) `jn-card` (shadow /
  border / outline) + hover lift (IPCard).
- **Flag** — always `<Icon :icon="'circle-flags:' + code.toLowerCase()" />`.
  Only two-letter codes and `FLAG_ICON_EXTRAS` ship (`common/flag-icon-subset.js`).
- **Dates & times** — via `utils/time-utils.js` + the vue-i18n locale; no
  hand-rolled `Intl` / `toLocaleDateString` without a why-comment.
- **Fit-to-width tokens** — IP / MAC strings in `<FitText>` (`HERO_TIERS` /
  `INLINE_TIERS`; `:max-lines="2"` on heroes); no length-threshold helpers.
  The Snapshot diff's mono, segment-highlighted lines excepted.
- **Filter tags** — `ToggleGroup :spacing="2"` of detached `h-7 rounded-full`
  pills, `w-full flex-wrap` (DnsResolver, IpCalculator); never `spacing=0`.
- **Shareable tool input** — watch `useActiveValue(() => route.query.q, {
  pathOf: () => route.path })` (immediate, so mount, later changes and a `q`
  changed while cached all run; another page's `q` never does), `router.replace`
  it on every run (AsnProfile); the URL is `/tools/<slug>?q=`. A `q` runs
  the tool only when a run needs no sign-in or quota (AsnProfile,
  IpCalculator); otherwise it just prefills (IpBlocklist).
- **Fixed option sets** — a closed list wider than one line is a `Select`.
- **Qualifier + input + run** — `Select` + `Input` in one `ButtonGroup`, the run
  Button in a second (DnsResolver); trigger `w-auto shrink-0`; never wraps.
- **Tables vs lists** — real per-column header semantics → `<table>`;
  otherwise a bordered `<ul class="rounded-lg border bg-card divide-y">`.
- **Dialog header** — the `<DialogHeader :icon :title />` primitive.
- **Toasts** — an immediate one is `store.setAlert`; one that waits, updates
  in place or shows once per page load is `store.queueToast` (plain object;
  `when: { delayMs, reach }` = `use-attention-gate.js`, `action.to` a route
  (a history step when it is the previous entry),
  `track` / `action.track` = `trackEvent` args on show / click),
  run by `use-toast-queue.js` in `Toast.vue` — never feature code there.
- **Site navigation** — one `Nav.vue` in `App.vue` above every route (fixed;
  `index.html` pads the body for it), never per page; `User` / `Preferences`
  sit beside it, one each. What a click does on the current route is
  `resolveNavTarget()` (`utils/nav-target.js`: scroll on Home, go home then
  scroll elsewhere, a tool → its page), carried out by `use-nav-target.js`;
  no section is highlighted off Home.
  - The link row collapses to the hamburger + Sheet when `use-nav-overflow.js`
    measures it doesn't fit (no breakpoint); `isMobile` only drives phone behaviour.
- **Footer** — four columns on the Advanced Tools grid: brand / Project / Docs
  & Support / Clients (gated: the CLI entry, on the curl domains, and the
  project credit line, hidden on the upstream site — `utils/upstream-site.js`);
  never repeats on-page content (tools, sections); the static shell renders in
  `Footer.vue`, while About / Changelog / Acknowledgement and the CLI dialog
  load lazily in `widgets/Footer*.vue` when opened; the Acknowledgement
  list is the grouped registry `data/acknowledgements.js`.
- **Page breadcrumb** — every page but Home opens its body with
  `<PageBreadcrumb :items />` above the `<h1>` (← Home / … / current page):
  real links, Home via `resolveBackTarget()`, section crumbs via the Nav's
  helper, a bare last crumb `aria-current="page"`. A tool page ends on the
  Advanced Tools crumb: its `<h1>` already names the tool. That `<h1>`
  (`data-page-heading`, `tabindex="-1"`) takes focus after a navigation
  (`utils/page-focus.js`), never on a history step or a query-only change.
  A tool marks its primary control `data-page-focus` (on the control, or a
  component root around it); the first Tab from the heading goes to the
  first one shown and enabled, so each layout may mark its own copy.
- **Page transitions** — View Transitions hooked in the router's
  `beforeResolve` (`utils/page-transition.js`: Home → page slides forward,
  → Home back, page → page fades; keyframes in `style/style.css`); none on a
  query-only change, the first load, reduced motion or a history step the
  browser animated itself. Only the Nav has a `view-transition-name` (it
  stays still). After a history step, `utils/revive-animations.js` replays
  the page's running CSS animations: iOS swipe-back leaves them frozen.
- **Responsive hide** — `.hidden` is `!important` (`style/style.css`), so
  `hidden sm:flex` never shows: write `max-sm:hidden`.
- **Drawer vs Sheet** — bottom Drawer only for a full-bleed expansion of an
  inline visual (ASNConnectivity's graph); side panels use `Sheet`; a tool is
  a page, never an overlay.
- **Motion** — hover lift `transition-transform duration-300 ease-out
  hover:-translate-y-1.5`; loading is `<Spinner />`, never pulse-dots.

## Testing

Composables and utils are the target (`tests/composable-*.test.js`); rendering /
browser APIs are out of scope — visual changes need the user in `pnpm dev`.
