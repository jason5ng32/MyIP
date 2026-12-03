// index.html's preconnect tags match server/preconnect.js, whose origins the
// static server repeats as a `Link` header.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import fs from 'node:fs';
import { PRECONNECT_LINK, PRECONNECT_ORIGINS } from '../server/preconnect.js';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8')
    .replace(/<!--[\s\S]*?-->/g, '');
const head = html.slice(0, html.indexOf('</head>'));

const preconnects = [...head.matchAll(/<link\b[^>]*\brel="preconnect"[^>]*>/gi)].map(([tag]) => tag);

describe('preconnect origins', () => {
    it('index.html preconnects to exactly the listed origins', () => {
        const hrefs = preconnects.map((tag) => tag.match(/\bhref="([^"]+)"/)?.[1]);
        assert.deepEqual(hrefs, [...PRECONNECT_ORIGINS]);
    });

    it('every preconnect is anonymous CORS, like the fetches it warms', () => {
        for (const tag of preconnects) {
            assert.match(tag, /\scrossorigin(?:\s|\/|>|="anonymous")/, tag);
        }
    });

    it('sits ahead of the stylesheet and script tags', () => {
        const firstPreconnect = head.indexOf(preconnects[0]);
        for (const marker of ['<link rel="stylesheet"', '<script type="module"', '<script>']) {
            const at = head.indexOf(marker);
            if (at !== -1) assert.ok(firstPreconnect < at, marker);
        }
    });

    it('the Link header names the same origins with crossorigin', () => {
        assert.equal(PRECONNECT_LINK,
            PRECONNECT_ORIGINS.map((origin) => `<${origin}>; rel=preconnect; crossorigin`).join(', '));
        assert.ok(PRECONNECT_ORIGINS.every((origin) => /^https:\/\/[^/]+$/.test(origin)));
    });
});
