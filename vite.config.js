import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { CodeInspectorPlugin } from 'code-inspector-plugin';
import { sentryVitePlugin } from '@sentry/vite-plugin';
import { PREFS_STORAGE_KEY } from './frontend/data/default-preferences.js';
import { LOCALE_CODES, FULL_LOCALE_CODES } from './common/locale-registry.js';
import { stripPack } from './common/locale-pack.js';
import { FIREBASE_AUTH_PROXY_PATH, firebaseAuthProxyTarget } from './common/firebase-auth-proxy.js';
import { subsetFlagIcons } from './common/flag-icon-subset.js';
import { precompressPlugin } from './common/precompress-plugin.js';

// `index.html` contains a small conditional block delimited by
// `<!-- @site-url:open -->` … `<!-- @site-url:close -->` and uses
// `__SITE_URL__` as the placeholder for an absolute origin.
function siteUrlHtmlPlugin(rawSiteUrl) {
  const siteUrl = (rawSiteUrl || '').trim().replace(/\/+$/, '');
  const blockRe = /[ \t]*<!--\s*@site-url:open\s*-->[\s\S]*?<!--\s*@site-url:close\s*-->\n?/g;
  const markerOpenRe = /[ \t]*<!--\s*@site-url:open\s*-->\n?/g;
  const markerCloseRe = /[ \t]*<!--\s*@site-url:close\s*-->\n?/g;
  return {
    name: 'site-url-html',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        if (!siteUrl) return html.replace(blockRe, '');
        return html
          .replace(markerOpenRe, '')
          .replace(markerCloseRe, '')
          .replaceAll('__SITE_URL__', siteUrl);
      },
    },
  };
}

// Locale packs mark untranslated strings with "" (TRANSLATING.md). Dropping
// them here — ahead of the built-in JSON handling, hence `enforce: 'pre'` —
// is what makes "" behave like an absent key at runtime: the app never holds
// one, so the i18n fallback chain resolves it. The whole folder is in scope;
// the convention belongs to locale packs, not to whichever file uses it today.
const localeStripPlugin = () => ({
  name: 'locale-strip-untranslated',
  enforce: 'pre',
  transform(code, id) {
    const file = id.replaceAll('\\', '/').split('?')[0];
    if (!file.includes('/frontend/locales/') || !file.endsWith('.json')) return null;
    return { code: JSON.stringify(stripPack(JSON.parse(code))), map: null };
  },
});

// Build-only inline script that modulepreloads the visitor's locale pack.
// Mount waits on the active locale's messages, but their dynamic import can
// only start after index.js has downloaded and executed — a serialized
// round-trip on the boot critical path. This plugin finds the emitted
// locale-pack chunks in the bundle and injects a small head script that
// picks the language exactly like locales/i18n.js (?hl= → stored prefs →
// browser language → en; tests/index-html-i18n.test.js runs it) and appends a
// <link rel="modulepreload"> for the packs mount awaits (bootLocales():
// a full locale's own pack, a beta locale's whole fallback chain) while the
// HTML is still streaming; the packs then download in parallel with the main
// bundle. A wrong pick only wastes one preload; the real import decides. Dev
// serves no bundle, so nothing is injected there.
const localePreloadPlugin = () => {
  const preloadScript = (chunks, fullCodes) => `(function () {
  var chunks = ${JSON.stringify(chunks)};
  var full = ${JSON.stringify(fullCodes)};
  // Mirrors matchLocale() in common/locale-registry.js.
  var match = function (tag) {
    var wanted = String(tag || '').toLowerCase();
    if (!wanted) return null;
    var codes = Object.keys(chunks);
    for (var i = 0; i < codes.length; i++) if (codes[i].toLowerCase() === wanted) return codes[i];
    var base = wanted.split('-')[0];
    for (var j = 0; j < codes.length; j++) if (codes[j].toLowerCase() === base) return codes[j];
    for (var k = 0; k < codes.length; k++) if (codes[k].toLowerCase().split('-')[0] === base) return codes[k];
    return null;
  };
  // An ?hl= matching no pack is ignored, as in utils/url-overrides.js.
  var lang = match(new URLSearchParams(location.search).get('hl'));
  if (!lang) {
    try {
      var stored = JSON.parse(localStorage.getItem(${JSON.stringify(PREFS_STORAGE_KEY)}) || '{}').lang;
      if (chunks[stored]) lang = stored;
    } catch (e) { /* malformed entry — fall through to the default pick */ }
  }
  if (!lang) lang = match(navigator.language) || 'en';
  // Same packs as bootLocales(): a full locale alone, else the fallback
  // chain (variant, base, en).
  var chain = [lang];
  if (full.indexOf(lang) === -1) {
    var base = lang.split('-')[0];
    if (base !== lang && chunks[base]) chain.push(base);
    if (chain.indexOf('en') === -1) chain.push('en');
  }
  chain.forEach(function (l) {
    if (!chunks[l]) return;
    var link = document.createElement('link');
    link.rel = 'modulepreload';
    link.crossOrigin = '';
    link.href = chunks[l];
    document.head.appendChild(link);
  });
})();`;

  return {
    name: 'locale-preload',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const chunks = {};
        for (const [fileName, chunk] of Object.entries(ctx.bundle || {})) {
          if (chunk.type !== 'chunk') continue;
          const facade = (chunk.facadeModuleId || '').replaceAll('\\', '/');
          // Optional region subtag leaves room for `zh-TW`; the privacy /
          // security-checklist packs sit a folder deeper and never match.
          const match = facade.match(/\/frontend\/locales\/([a-z]{2}(?:-[A-Za-z]{2,4})?)\.json$/);
          if (match) chunks[match[1]] = '/' + fileName;
        }
        // Registry order, so the sibling `match()` settles on is the one the
        // app itself would pick.
        const ordered = {};
        for (const code of LOCALE_CODES) if (chunks[code]) ordered[code] = chunks[code];
        if (Object.keys(ordered).length === 0) return html;
        return {
          html,
          tags: [{
            tag: 'script',
            children: preloadScript(ordered, FULL_LOCALE_CODES.filter((code) => ordered[code])),
            injectTo: 'head',
          }],
        };
      },
    },
  };
};

// Serves `virtual:flag-icons`: the circle-flags collection trimmed to the
// icons the app renders (common/flag-icon-subset.js), instead of all of it.
const flagIconsPlugin = () => {
  const id = 'virtual:flag-icons';
  const resolvedId = '\0' + id;
  const sourcePath = createRequire(import.meta.url).resolve('@iconify-json/circle-flags/icons.json');
  return {
    name: 'flag-icons-subset',
    resolveId: (source) => (source === id ? resolvedId : null),
    load(loadId) {
      if (loadId !== resolvedId) return null;
      this.addWatchFile(sourcePath);
      const subset = subsetFlagIcons(JSON.parse(readFileSync(sourcePath, 'utf8')));
      return `export default ${JSON.stringify(subset)};`;
    },
  };
};

export default defineConfig(({ mode }) => {
  // Empty prefix: load every .env key for the config itself (the client still
  // only sees VITE_*); real environment variables win over .env.
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env };

  // Sentry source-map upload — build-time only. Needs SENTRY_AUTH_TOKEN and a
  // production SENTRY_ENVIRONMENT (unset means production, matching the
  // backend convention) — dev/test builds neither generate nor upload maps.
  // Maps go to Sentry, then get deleted from dist/ — users never download them.
  const sentryUploadEnabled = !!env.SENTRY_AUTH_TOKEN
    && (env.SENTRY_ENVIRONMENT || 'production') === 'production';
  // Stamped into every chunk by the plugin below, so the SDK can tell our stack
  // frames from third-party ones. Empty in a build the plugin doesn't run in:
  // sentry-init.js then leaves the tagging out.
  const sentryApplicationKey = sentryUploadEnabled ? 'myip' : '';

  const backEndPort = parseInt(env.BACKEND_PORT || 11966, 10);
  const frontEndPort = parseInt(env.FRONTEND_PORT || 18966, 10);
  const firebaseAuthTarget = firebaseAuthProxyTarget(env.VITE_FIREBASE_PROJECT_ID);

  return {
    define: {
      __SENTRY_APPLICATION_KEY__: JSON.stringify(sentryApplicationKey),
    },
    plugins: [
      vue({
        template: {
          compilerOptions: {
            isCustomElement: (tag) => tag === 'pwa-install'
          }
        }
      }),
      tailwindcss(),
      siteUrlHtmlPlugin(env.VITE_SITE_URL),
      localeStripPlugin(),
      localePreloadPlugin(),
      flagIconsPlugin(),
      CodeInspectorPlugin({
        bundler: 'vite',
        hideDomPathAttr: true,
        behavior: {
          copy: '{file}',
        },
      }),
      precompressPlugin(),
      // Must stay last so it sees the final emitted chunks. Release name
      // defaults to the current git commit SHA; the plugin injects the same
      // release into the SDK at runtime, tying events to their sourcemaps.
      sentryUploadEnabled && sentryVitePlugin({
        org: env.SENTRY_ORG,
        project: env.SENTRY_PROJECT_FRONTEND,
        authToken: env.SENTRY_AUTH_TOKEN,
        applicationKey: sentryApplicationKey,
        telemetry: false,
        sourcemaps: {
          // Rolldown's module-loading runtime chunk has no source to map —
          // skip it so every build doesn't warn about its missing .map
          ignore: ['**/rolldown-runtime*.js'],
          filesToDeleteAfterUpload: ['dist/**/*.map'],
        },
      }),
    ],
    resolve: {
      alias: {
        '@': '/frontend',
      },
    },
    build: {
      // Hidden sourcemaps exist only for the Sentry upload; without a token,
      // don't generate them at all (they'd end up publicly served from dist/)
      sourcemap: sentryUploadEnabled ? 'hidden' : false,
      rollupOptions: {
        // @vueuse/core ships a couple of /* #__PURE__ */ comments in positions
        // Rolldown (Vite 8's new bundler) can't interpret. They're harmless —
        // just slightly less aggressive tree-shaking for those call sites —
        // but the warnings clutter every build. Filter them out and let
        // everything else through. Drop this once @vueuse/core fixes positions.
        onwarn(warning, defaultHandler) {
          if (warning.code === 'INVALID_ANNOTATION' && warning.id?.includes('@vueuse/core')) {
            return;
          }
          defaultHandler(warning);
        },
        output: {
          assetFileNames: (assetInfo) => {
            if (assetInfo.fileName && (assetInfo.fileName.endsWith('.woff') || assetInfo.fileName.endsWith('.woff2'))) {
              return 'fonts/[name][extname]';
            }
            return 'assets/[name]-[hash][extname]';
          },
          chunkFileNames: 'assets/[name].[hash].js',
        }
      },
      chunkSizeWarningLimit: 1000,
    },
    server: {
      host: '0.0.0.0',
      port: frontEndPort,
      proxy: {
        '/api': `http://localhost:${backEndPort}`,
        // Firebase Auth handler, as frontend-server.js serves it in production
        ...(firebaseAuthTarget && {
          [FIREBASE_AUTH_PROXY_PATH]: { target: firebaseAuthTarget, changeOrigin: true },
        }),
      },
      allowedHosts: ['dev.ipcheck.ing', 'test.ipcheck.ing'],
    }
  };
});
