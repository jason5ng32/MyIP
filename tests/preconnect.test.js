// index.html's preconnect tags match server/preconnect.js, whose origins the
// static server repeats as a `Link` header.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import fs from 'node:fs';
import { PRECONNECT_LINK, PRECONNECT_ORIGINS } from '../server/preconnect.js';

// index.html's text outside `<!-- … -->` comments.
const withoutComments = (text) => {
    const parts = [];
    let at = 0;
    while (at < text.length) {
        const open = text.indexOf('<!--', at);
        if (open === -1) break;
        parts.push(text.slice(at, open));
        const close = text.indexOf('-->', open + 4);
        at = close === -1 ? text.length : close + 3;
    }
    if (at < text.length) parts.push(text.slice(at));
    return parts.join('');
};

const html = withoutComments(fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8'));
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
