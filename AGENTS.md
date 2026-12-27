# AGENTS.md

Single source of truth for anyone — human or AI — contributing to MyIP.
Area-specific details: @frontend/AGENTS.md (Vue SPA) · @api/AGENTS.md (Express API).

## Local skill discovery

Before choosing a workflow for a project task, check the repository-root
`.skills/` **directory**. It contains local skills at `.skills/<name>/SKILL.md`
and may not appear in the agent's automatically supplied skill list.

- If the directory exists, discover its skill files with
  `rg --files --hidden --no-ignore .skills -g SKILL.md` (it is gitignored).
- Read each skill's frontmatter `name` and `description`; read the full
  `SKILL.md` for any skill that applies, then follow its workflow.
- Complete this discovery before choosing a fallback tool or telling the
  user that a project capability or service is unavailable. Load supporting
  files only when the selected skill requires them.

## Overview

**MyIP** (IPCheck.ing) is an open-source IP toolbox: IP lookup, connectivity
tests, WebRTC / DNS-leak detection, speed test, MTR, Whois, ASN profile,
security checklist, browser information, anonymity checks, persona check, IP
calculator, snapshot history, and more. Single repo, two halves: a Vue 3 SPA
front-end and an Express 5 back-end API.

Licensed under AGPL-3.0-only (`LICENSE`).

## Stack

| Layer | Technology |
|---|---|
| Frontend | Vue 3 (`<script setup>`) · Pinia · vue-router (HTML5 history) · vue-i18n (locales registered in `common/locale-registry.js`) |
| Build | Vite + `@vitejs/plugin-vue`; Tailwind CSS v4 + `tw-animate-css` |
| UI | shadcn-vue copy-in primitives (reka-ui) · lucide icons · circle-flags via `@iconify/vue` · vaul-vue drawer · vue-sonner toast |
| Backend | Express 5 |
| Logger | `pino` singleton at `server/logger.js` (+ `pino-http`, opt-in) |
| Auth | Firebase Auth (optional, env-gated) |
| User storage | Postgres via `pg` + plain SQL migrations applied at boot (optional, env-gated by `DATABASE_URL`, lazily loaded — see api/AGENTS.md) |
| Error monitoring | Sentry — optional & env-gated on both halves: `@sentry/vue` (no `VITE_SENTRY_DSN_FRONTEND`, no Sentry in the build — see frontend/AGENTS.md) + `@sentry/node` (no `SENTRY_DSN_BACKEND`, never loaded — see api/AGENTS.md) |
| PWA | `manifest.webmanifest` only — installable but online-only, no service worker |
| Tests | Node built-in test runner (`node --test`) |
| Runtime libs | chart.js · chartjs-chart-geo · @cloudflare/speedtest · maxmind · whoiser · tldts-icann · thumbmarkjs · ua-parser-js · @vueuse/core |

## Commands

| Command | What it does |
|---|---|
| `pnpm dev` | Vite + backend (nodemon) together |
| `pnpm build` | Front-end production build |
| `pnpm preview` | Vite preview of the build output |
| `pnpm start` | Built front-end + backend |
| `pnpm test` | Run all `tests/*.test.js` specs |
| `pnpm lint` | ESLint over JS and Vue (`eslint.config.js`): mistakes only, no formatting or TypeScript rules |
| `pnpm check` | `lint` + `test` + `build` — the pre-commit self-check |
| `pnpm run deploy` | Production deploy (`scripts/deploy.js`): pull, install, build, restart via pm2, wait for both servers to answer, then the optional local edge-cache purge script (bare `pnpm deploy` is pnpm's own command); one run at a time per checkout; `--if-changed` makes it a no-op unless upstream has a commit not yet deployed here (for a scheduler) |

**pnpm only** (pinned via `packageManager`); `pnpm-lock.yaml` is committed and
`pnpm-workspace.yaml` holds the `allowBuilds` install-script approvals. Never
use npm / yarn — they'd produce a competing lockfile.

## Project layout

```
.
├── AGENTS.md                    ← this file
├── frontend/                    ← Vue 3 SPA (see frontend/AGENTS.md)
├── api/                         ← Express handlers (see api/AGENTS.md)
├── server/                      ← backend-only code (logger / guards / …;
│                                  datasets/ = the offline dataset engine,
│                                  db/ = the optional user storage +
│                                  its SQL migrations)
├── common/                      ← code the frontend or build imports too
│                                  (valid-ip / fetch-with-timeout / …) + the
│                                  dataset dirs (`*-db/`, a self-host mount point)
├── tests/                       ← Node test runner specs
├── backend-server.js            ← Express app (default port 11966)
├── sentry-instrument.js         ← backend Sentry bootstrap via `node --import`;
│                                  no-op without SENTRY_DSN_BACKEND
├── frontend-server.js           ← static server for `pnpm start` (+ SPA fallback,
│                                  the build's precompressed assets)
├── ecosystem.config.cjs         ← pm2 definitions (carries the `--import` flag;
│                                  `scripts/deploy.js` restarts through it)
├── index.html                   ← Vite entry
├── vite.config.js / jsconfig.json (alias @ → frontend/) / package.json
```

## Conventions

### Language

- **JavaScript only.** New files are `.js` / `.vue`; no `lang="ts"`, no
  TypeScript migration.
- **English by default** for code comments, commit messages, and AGENTS.md.
  Locale packs obviously carry their own language; planning docs are free.
- **Name the service, not its status.** Public text (code, comments, tests,
  docs) never describes the IPCheck.ing API as non-public; name it "the
  IPCheck.ing API", or describe the capability (`ipChecking`, sign-in).

### Functions

- **New functions use `const` arrow syntax** (`const fn = async () => {}`),
  not `function` declarations. Object methods keep shorthand. Arrow consts
  aren't hoisted — declare before use. Applies to new / rewritten code only;
  don't mass-convert existing declarations.

### Dependency direction

Imports point one way; `tests/dependency-direction.test.js` enforces it (its
allowlist names each known exception, and fails once one is gone):

- `common/` imports only `common/`; `common/codes/` imports nothing;
  `server/` never imports `api/` or `frontend/`.
- In `frontend/`, only `utils/` imports `common/` — through thin re-export
  bridges (`utils/ip/valid-ip.js`). `utils/` imports no app layer
  (composables, components, store, router, entry points); `data/` only `data/`.
- Inside `utils/`: `codes/` ← `ip/` ← `features/` · `report/`. `codes/`
  imports only `common/codes/` and itself; `ip/` never imports `features/`
  or `report/`; `report/` never imports `features/`.
- A locale-free code list the report validator checks is written once, in
  `common/codes/<domain>.js`, bridged by `utils/codes/<domain>.js`; the
  recording module, `report-schema.js` and the report builders only import
  it. Its code → i18n-key map lives once in `utils/codes/<domain>-labels.js`,
  used by every view (live card, report page, Snapshots diff).

Beside it, `tests/provider-neutrality.test.js` keeps the core neutral about
the IPCheck.ing API: identity gates, source-id `0` checks, `advancedData`
reads, quoted gate strings, whole header spreads, its env variables and its
hostname / name in code are allowed only in listed files (lists only shrink),
and the naming rule above is checked in all public text.

### Comments

- **Every new file opens with a header comment** stating its purpose —
  except `frontend/components/ui/`, which holds shadcn-vue CLI output kept
  verbatim so it can be re-synced (see frontend/AGENTS.md).
- **Large templates / functions carry block comments** per meaningful region.
- **Comments describe the code as it is now** — no changelog narration
  (`previously…`, `…fixes that`); git history covers the past. A comment
  stays shorter than the code it explains.

### i18n coverage

- Copy-surfacing features land in **every `full` locale** in the same change —
  including `frontend/data/changelog.json` entries (`tests/changelog.test.js`
  and `tests/locale-packs.test.js` enforce it against `en`). `beta` locales are
  free to lag: their gaps resolve down the fallback chain in
  `common/locale-registry.js`, which is also where a new language is registered.
- A new language is merged as `full` only — complete and reviewed by a native
  speaker; Spanish, German and Japanese are the ones taken. `beta` is the state
  of a pack still being written.
- Contributor-facing walkthrough: [TRANSLATING.md](TRANSLATING.md) — keep it in
  step when the registry, the pack gate or `pnpm i18n-status` changes.

### Logging (backend)

- **Always the shared logger** (`server/logger.js`) in backend files; bare
  `console.*` is banned there (frontend keeps using `console.*`).
- Pino first-arg-is-context: `logger.error({ err, ip }, 'short message')`.
- Env knobs: `LOG_LEVEL` (default info), `LOG_FORMAT=json` for shippers,
  `LOG_HTTP=true` to mount `pino-http` on `/api` (off by default; handlers
  never log "received request" lines themselves). No `NODE_ENV` anywhere.
- Startup-only lines lead with an emoji (🚀 listening · 📦 ready ·
  📥 downloading · 🛡️ security · 🗓️ schedule · ⚠️ recoverable
  · ❌ failure); per-request logs stay plain.

## Testing

- Any non-visual logic exercisable without a network call — pure functions,
  composables with mockable inputs, transforms, validators — ships with a
  spec in `tests/`, in the same change (don't defer; update affected tests
  when behavior shifts).
- UI rendering, real network behavior, and browser APIs are out of scope.
- **`pnpm check` must be green before handing off.**

## Security & Boundaries

Access control and timeouts live in shared middleware, not handlers
(details in @api/AGENTS.md):

- `requireReferer` is global on `/api/*`; `requirePublicIP()` per-route —
  handlers never repeat these checks.
- Every upstream HTTP call goes through `fetchUpstream`
  (`common/fetch-with-timeout.js`, 8s timeout). Never a bare `fetch()` in `api/`.

## Workflow

- **Branch discipline — `dev` in, `dev` out.** `main` only moves via
  dev → main PRs. From a worktree, fast-forward dev with `git push . HEAD:dev`
  (repo has `receive.denyCurrentBranch=updateInstead`), not `git update-ref`.
- **No commits without explicit user approval** — AI edits → user reviews →
  user tests → user says "commit". Even with tests green, visual changes need
  user eyes before landing.
- **One concern per commit**, message style per `git log`
  (`Feat(xxx):` / `Fix(ui):` / `Refactor(xxx):` / `Style:` / `Chore:`),
  AI adds itself as co-author.
- **Self-test before handing off** (`pnpm check`); if a change is visual and
  headless-unverifiable, say so explicitly.
- **On every commit, scan AGENTS.md (root + relevant sub-file) for
  staleness** — conventions, renames, flipped rules, dead examples get fixed
  in the same commit. Doc drift is this file's main failure mode.

---

If [local-context.md](./local-context.md) exists in the workspace root, read
it too — it lists machine-local Knowledge Hub paths (not in git).
