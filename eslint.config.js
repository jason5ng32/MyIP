// ESLint: finds mistakes in plain JavaScript and Vue templates. No formatting
// rules (.editorconfig covers the basics) and no TypeScript rules.

import { fileURLToPath } from 'node:url';
import { defineConfig, includeIgnoreFile } from 'eslint/config';
import js from '@eslint/js';
import vue from 'eslint-plugin-vue';
import globals from 'globals';

export default defineConfig([
  includeIgnoreFile(fileURLToPath(new URL('.gitignore', import.meta.url))),

  js.configs.recommended,
  vue.configs['flat/essential'],

  {
    rules: {
      // Unused on purpose: `const { drop, ...rest }`, and a loop's `_i`
      'no-unused-vars': ['error', { varsIgnorePattern: '^_', ignoreRestSiblings: true }],
      // Invisible characters are spelled as escapes, in text too
      'no-irregular-whitespace': ['error', { skipStrings: false }],
      'vue/multi-word-component-names': 'off',
      // A component used in a template but never imported; these are global
      'vue/no-undef-components': ['error', {
        ignorePatterns: ['^Router(Link|View)$', '^i18n-t$', '^pwa-install$'],
      }],
    },
  },

  // Garland pieces loop over a one-item array to name a value, keyed by the slot's index
  {
    files: ['frontend/components/festival/**/*.vue'],
    rules: { 'vue/valid-v-for': 'off' },
  },

  // Which globals exist where: a Node global in the front end is an error,
  // and the other way round
  {
    files: ['frontend/**/*.{js,vue}'],
    languageOptions: {
      globals: { ...globals.browser, __SENTRY_APPLICATION_KEY__: 'readonly' },
    },
  },
  {
    files: ['common/**/*.js'],
    languageOptions: { globals: globals['shared-node-browser'] },
  },
  {
    files: ['*.js', '*.cjs', 'api/**/*.js', 'server/**/*.js', 'scripts/**/*.js', 'tests/**/*.js'],
    languageOptions: { globals: globals.node },
  },
]);
