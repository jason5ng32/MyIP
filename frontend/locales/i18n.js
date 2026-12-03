import { createI18n } from 'vue-i18n';
import { PREFS_STORAGE_KEY } from '../data/default-preferences.js';
import {
  LOCALE_CODES,
  FULL_LOCALE_CODES,
  FALLBACK_LOCALE,
  fallbackChain,
  matchLocale,
  toHtmlLang,
} from '../utils/locale-registry.js';
import { readUrlOverrides } from '../utils/url-overrides.js';

// Locale messages are loaded on demand so the first-paint path carries only the
// language actually in use. Bundling all four eagerly cost ~44 KB gzipped of dead
// weight (three unused locales). Switching language persists the choice and
// re-boots the app (Preferences.prefLanguage → setLanguage() on next load), so
// only ONE locale is ever active per page load — main.js loads it before mount.
//
// NOTE: the security-checklist datasets (security-checklist/*.json) are likewise
// kept off this path — that tool loads its own locale's dataset on demand
// (see SecurityChecklist.vue).
//
// Packs are discovered by glob, the registry decides which of them the UI
// offers. The glob is a Vite build-time macro, and the Node test runner
// imports this module for real (through store.js) — hence the guard.
let localePacks = {};
try {
  localePacks = import.meta.glob('./*.json');
} catch { /* not running under Vite */ }
const localeLoaders = Object.fromEntries(
  LOCALE_CODES
    .filter((code) => localePacks[`./${code}.json`])
    .map((code) => [code, localePacks[`./${code}.json`]]),
);

const supportedLanguages = Object.keys(localeLoaders);

// Read the saved language from the current prefs key. The key comes from
// default-preferences.js so it stays in step with what store.js writes.
function readStoredLang() {
  const raw = localStorage.getItem(PREFS_STORAGE_KEY);
  if (!raw) return null;
  try {
    const prefs = JSON.parse(raw);
    if (supportedLanguages.includes(prefs?.lang)) return prefs.lang;
  } catch { /* malformed entry — fall through to the default pick */ }
  return null;
}

// ?hl= (a URL override, utils/url-overrides.js) → stored preference →
// browser language → en. Tags go through matchLocale, so a regional one
// (?hl=zh-CN, a zh-TW browser) lands on the closest pack; an ?hl= matching
// no pack is ignored.
const setLanguage = () => {
  const hl = readUrlOverrides(window.location.search, { localeCodes: supportedLanguages }).lang;
  if (hl) return hl;

  const storedLang = readStoredLang();
  if (storedLang) return storedLang;

  const browserLanguage = navigator.language || navigator.userLanguage;
  return matchLocale(browserLanguage, supportedLanguages) || FALLBACK_LOCALE;
};

const activeLocale = setLanguage();

// Per-locale fallback chains; only regional variants need one of their own
// (zh-TW → zh → en), everything else takes the default.
const fallbackLocale = Object.fromEntries(
  LOCALE_CODES
    .map((code) => [code, fallbackChain(code).slice(1)])
    .filter(([, chain]) => chain.length > 1),
);
fallbackLocale.default = [FALLBACK_LOCALE];

// Messages are empty at startup, injected by loadActiveLocaleMessages.
// A beta locale ships an incomplete pack by design, so a key resolving down
// the chain is normal — the warnings would be noise.
const i18n = createI18n({
  legacy: false,
  locale: activeLocale,
  fallbackLocale,
  missingWarn: false,
  fallbackWarn: false,
  messages: {},
});

// Load one locale's messages into the instance (memoized). A chunk that
// resolves without a default export leaves the locale unregistered rather
// than throwing — keys resolve down the chain.
const loaded = new Set();
async function loadOne(locale) {
  if (loaded.has(locale) || !localeLoaders[locale]) return;
  const mod = await localeLoaders[locale]();
  const msgs = mod?.default;
  if (!msgs) return;
  i18n.global.setLocaleMessage(locale, msgs);
  loaded.add(locale);
}

// The packs the first render waits on: a full locale's own pack covers every
// key, so its fallbacks load after mount; a beta locale needs its whole chain.
const bootPacks = (code, fullCodes, chain) => (fullCodes.includes(code) ? [code] : chain);

// vite.config.js's preload script repeats this (tests/index-html-i18n.test.js).
export const bootLocales = (code, fullCodes = FULL_LOCALE_CODES) =>
  bootPacks(code, fullCodes, fallbackChain(code));

// Loads the packs of `chain` not loaded yet, in parallel. allSettled: one
// unreachable pack leaves the UI partly translated, never blank.
export const loadChainPacks = async ({ chain, loadOne, isLoaded }) => {
  await Promise.allSettled(chain.filter((code) => !isLoaded(code)).map((code) => loadOne(code)));
};

// Loads the boot packs of `active` (its fallback `chain` starts with it); if
// its own pack is still missing after that, the rest of the chain too.
export const loadBootPacks = async ({ active, fullCodes, chain, loadOne, isLoaded }) => {
  await loadChainPacks({ chain: bootPacks(active, fullCodes, chain), loadOne, isLoaded });
  if (!isLoaded(active)) await loadChainPacks({ chain, loadOne, isLoaded });
};

const packLoading = () => ({
  chain: fallbackChain(activeLocale),
  loadOne,
  isLoaded: (code) => loaded.has(code),
});

// The rest of the active locale's fallback chain — vue-i18n can only fall back
// to messages that are actually in the instance. Called after mount.
export const loadFallbackLocaleMessages = async () => {
  await loadChainPacks(packLoading());
};

// Awaited in main.js before mount so the first render is already translated.
export const loadActiveLocaleMessages = async () => {
  await loadBootPacks({ ...packLoading(), active: activeLocale, fullCodes: FULL_LOCALE_CODES });
  updateMeta();
};

// Update meta tags (depends on messages, so call after loadActiveLocaleMessages).
function updateMeta() {
  // Keep the declared page language in step with the rendered one. The
  // index.html boot script already set it from its own pick, which covers
  // full locales only; a stale lang makes browser auto-translate re-translate
  // already-localized content (and its DOM rewrites break Vue's patching).
  // Also what screen readers key on.
  // htmlLang is the precise tag: zh declares zh-CN so Han glyph fallback stays
  // Simplified on ja / zh-TW systems.
  document.documentElement.lang = toHtmlLang(activeLocale);

  document.title = i18n.global.t('page.title');

  const metaKeywords = document.querySelector('meta[name="keywords"]');
  const metaDescription = document.querySelector('meta[name="description"]');
  if (metaKeywords) {
      metaKeywords.setAttribute('content', i18n.global.t('page.keywords'));
  }
  if (metaDescription) {
      metaDescription.setAttribute('content', i18n.global.t('page.description'));
  }
}

export default i18n;
