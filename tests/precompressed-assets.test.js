// The static server's precompressed assets (server/precompressed-assets.js)
// and its headers (server/static-headers.js), on a throwaway express app
// over a temporary dist on loopback.

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import express from 'express';
import {
    assetPathOf, indexPrecompressed, onVariantSent, precompressedAssets, snapshotHeaders,
} from '../server/precompressed-assets.js';
import { createStaticHeaders } from '../server/static-headers.js';
import { PRECONNECT_LINK } from '../server/preconnect.js';

const JS = 'export const value = "precompressed";\n'.repeat(100);
const CSS = 'body { color: red; }\n'.repeat(100);
const IMMUTABLE = `public, max-age=${24 * 60 * 60 * 365}, immutable`;

let root;
let server;
let port;

// One request on loopback; resolves with status, headers and the raw body.
const request = (urlPath, { method = 'GET', headers = {} } = {}) => new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: urlPath, method, headers }, (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    });
    req.on('error', reject);
    req.end();
});

before(async () => {
    root = mkdtempSync(path.join(tmpdir(), 'myip-precompressed-'));
    const assets = path.join(root, 'assets');
    mkdirSync(path.join(assets, 'sub'), { recursive: true });
    writeFileSync(path.join(assets, 'app.js'), JS);
    writeFileSync(path.join(assets, 'app.js.br'), zlib.brotliCompressSync(JS));
    writeFileSync(path.join(assets, 'app.js.gz'), zlib.gzipSync(JS));
    writeFileSync(path.join(assets, 'sub', 'style.css'), CSS);
    writeFileSync(path.join(assets, 'sub', 'style.css.gz'), zlib.gzipSync(CSS));
    writeFileSync(path.join(assets, 'plain.js'), JS);
    writeFileSync(path.join(assets, 'gone.js'), JS);
    writeFileSync(path.join(assets, 'gone.js.br'), zlib.brotliCompressSync(JS));
    writeFileSync(path.join(assets, 'logo.svg.br'), 'not indexed');
    writeFileSync(path.join(root, 'secret.js.br'), 'outside assets');
    writeFileSync(path.join(root, 'index.html'), '<!doctype html><title>t</title>');

    const setHeaders = createStaticHeaders(root);
    const app = express();
    app.use(precompressedAssets({ root, setHeaders }));
    app.use(express.static(root, { setHeaders }));
    await new Promise((resolve) => {
        server = app.listen(0, '127.0.0.1', resolve);
    });
    port = server.address().port;
});

after(async () => {
    await new Promise((resolve) => server.close(resolve));
    rmSync(root, { recursive: true, force: true });
});

describe('indexPrecompressed', () => {
    it('lists only variants of precompressible files', () => {
        assert.deepEqual([...indexPrecompressed(path.join(root, 'assets'))].sort(),
            ['app.js.br', 'app.js.gz', 'gone.js.br', 'sub/style.css.gz']);
    });

    it('is empty for a missing directory', () => {
        assert.equal(indexPrecompressed(path.join(root, 'nope')).size, 0);
    });
});

describe('assetPathOf', () => {
    it('decodes paths under /assets/', () => {
        assert.equal(assetPathOf('/assets/app.js'), 'app.js');
        assert.equal(assetPathOf('/assets/sub/style%2Ecss'), 'sub/style.css');
    });

    it('rejects paths outside, malformed or leaving the directory', () => {
        for (const bad of ['/app.js', '/assets/', '/assets/../secret.js', '/assets/%2e%2e/secret.js',
            '/assets/sub/..%2F..%2Fsecret.js', '/assets/..%5csecret.js', '/assets//app.js', '/assets/%E0%A4%A',
            '/assets/app.js%00', '/assets/./app.js']) {
            assert.equal(assetPathOf(bad), null, bad);
        }
    });
});

describe('precompressedAssets', () => {
    it('serves br when accepted, with the original type and static headers', async () => {
        const res = await request('/assets/app.js', { headers: { 'accept-encoding': 'gzip, deflate, br' } });
        assert.equal(res.status, 200);
        assert.equal(res.headers['content-encoding'], 'br');
        assert.equal(zlib.brotliDecompressSync(res.body).toString(), JS);
        assert.equal(res.headers['content-length'], String(res.body.length));
        assert.equal(res.headers['cache-control'], IMMUTABLE);
        assert.equal(res.headers.vary, 'Accept-Encoding');
        assert.equal(res.headers['accept-ranges'], undefined);
        assert.ok(res.headers.etag && res.headers['last-modified']);
    });

    it('sends the same Content-Type as the static layer', async () => {
        const plain = await request('/assets/app.js');
        const br = await request('/assets/app.js', { headers: { 'accept-encoding': 'br' } });
        assert.equal(plain.headers['content-encoding'], undefined);
        assert.match(plain.headers['content-type'], /javascript; charset=utf-8/);
        assert.equal(br.headers['content-type'], plain.headers['content-type']);

        const css = await request('/assets/sub/style.css', { headers: { 'accept-encoding': 'gzip' } });
        const plainCss = await request('/assets/sub/style.css');
        assert.equal(css.headers['content-type'], plainCss.headers['content-type']);
        assert.match(css.headers['content-type'], /^text\/css/);
    });

    it('falls back to gzip when br is refused or missing', async () => {
        const refused = await request('/assets/app.js', { headers: { 'accept-encoding': 'br;q=0, gzip' } });
        assert.equal(refused.headers['content-encoding'], 'gzip');
        assert.equal(zlib.gunzipSync(refused.body).toString(), JS);

        const missing = await request('/assets/sub/style.css', { headers: { 'accept-encoding': 'br, gzip' } });
        assert.equal(missing.headers['content-encoding'], 'gzip');
        assert.equal(zlib.gunzipSync(missing.body).toString(), CSS);
    });

    it('falls through uncompressed, still with Vary, when nothing matches', async () => {
        for (const [urlPath, encoding] of [['/assets/plain.js', 'br, gzip'], ['/assets/app.js', 'identity'],
            ['/assets/app.js', 'br;q=0, gzip;q=0'], ['/assets/app.js', undefined]]) {
            const res = await request(urlPath, { headers: encoding ? { 'accept-encoding': encoding } : {} });
            assert.equal(res.status, 200, urlPath);
            assert.equal(res.headers['content-encoding'], undefined, `${urlPath} ${encoding}`);
            assert.equal(res.body.toString(), JS);
            assert.equal(res.headers.vary, 'Accept-Encoding');
            assert.equal(res.headers['cache-control'], IMMUTABLE);
        }
    });

    it('answers HEAD with the variant headers and no body', async () => {
        const res = await request('/assets/app.js', { method: 'HEAD', headers: { 'accept-encoding': 'br' } });
        assert.equal(res.status, 200);
        assert.equal(res.headers['content-encoding'], 'br');
        assert.ok(Number(res.headers['content-length']) > 0);
        assert.equal(res.body.length, 0);
    });

    it('answers a matching conditional request with 304', async () => {
        const first = await request('/assets/app.js', { headers: { 'accept-encoding': 'br' } });
        const again = await request('/assets/app.js', {
            headers: { 'accept-encoding': 'br', 'if-none-match': first.headers.etag },
        });
        assert.equal(again.status, 304);
        const gzip = await request('/assets/app.js', { headers: { 'accept-encoding': 'gzip' } });
        assert.notEqual(gzip.headers.etag, first.headers.etag);
    });

    it('leaves Range requests to the static layer', async () => {
        const res = await request('/assets/app.js', { headers: { 'accept-encoding': 'br', range: 'bytes=0-9' } });
        assert.equal(res.status, 206);
        assert.equal(res.headers['content-encoding'], undefined);
        assert.equal(res.body.toString(), JS.slice(0, 10));
    });

    it('ignores other methods', async () => {
        const res = await request('/assets/app.js', { method: 'POST', headers: { 'accept-encoding': 'br' } });
        assert.equal(res.headers['content-encoding'], undefined);
    });

    it('never serves a file outside the assets directory', async () => {
        for (const urlPath of ['/assets/../secret.js', '/assets/%2e%2e/secret.js', '/assets/..%2fsecret.js']) {
            const res = await request(urlPath, { headers: { 'accept-encoding': 'br' } });
            assert.equal(res.headers['content-encoding'], undefined, urlPath);
            assert.ok(!res.body.toString().includes('outside assets'), urlPath);
        }
    });

    it('falls through when an indexed variant is gone', async () => {
        rmSync(path.join(root, 'assets', 'app.js.gz'));
        const res = await request('/assets/app.js', { headers: { 'accept-encoding': 'gzip' } });
        assert.equal(res.status, 200);
        assert.equal(res.headers['content-encoding'], undefined);
        assert.match(res.headers['content-type'], /javascript/);
        assert.equal(res.body.toString(), JS);
        assert.equal(res.headers['cache-control'], IMMUTABLE);
        assert.equal(res.headers.vary, 'Accept-Encoding');
    });

    it('answers a clean 404 when the variant and the file are both gone', async () => {
        rmSync(path.join(root, 'assets', 'gone.js.br'));
        rmSync(path.join(root, 'assets', 'gone.js'));
        const res = await request('/assets/gone.js', { headers: { 'accept-encoding': 'br' } });
        assert.equal(res.status, 404);
        assert.doesNotMatch(res.headers['cache-control'] ?? '', /immutable/);
        assert.equal(res.headers['content-encoding'], undefined);
        assert.equal(res.headers.vary, undefined);
    });
});

describe('onVariantSent', () => {
    // A response stub holding headers in a Map.
    const fakeRes = (headers = {}, headersSent = false) => {
        const map = new Map(Object.entries(headers));
        return {
            headersSent,
            destroyed: false,
            getHeader: (name) => map.get(name),
            setHeader: (name, value) => map.set(name, value),
            removeHeader: (name) => map.delete(name),
            destroy() { this.destroyed = true; },
            headers: map,
        };
    };

    it('does nothing once the variant is sent', () => {
        const res = fakeRes({ 'Content-Encoding': 'br' });
        let nexts = 0;
        onVariantSent(res, () => { nexts += 1; }, new Map())(undefined);
        assert.equal(nexts, 0);
        assert.equal(res.destroyed, false);
        assert.equal(res.headers.get('Content-Encoding'), 'br');
    });

    it('ends the response on a failure after the headers went out', () => {
        const res = fakeRes({}, true);
        let nexts = 0;
        onVariantSent(res, () => { nexts += 1; }, new Map())(new Error('read failed'));
        assert.equal(res.destroyed, true);
        assert.equal(nexts, 0);
    });

    it('restores the headers held on entry and hands the request on', () => {
        const res = fakeRes({ Vary: 'Origin' });
        const saved = snapshotHeaders(res);
        for (const [name, value] of [['Cache-Control', IMMUTABLE], ['Vary', 'Origin, Accept-Encoding'],
            ['Content-Encoding', 'br'], ['Content-Type', 'text/javascript'], ['ETag', 'W/"1"'],
            ['Last-Modified', 'now'], ['Content-Length', '10'], ['Accept-Ranges', 'bytes']]) {
            res.setHeader(name, value);
        }
        let nexts = 0;
        onVariantSent(res, () => { nexts += 1; }, saved)(Object.assign(new Error('gone'), { status: 404 }));
        assert.equal(nexts, 1);
        assert.equal(res.destroyed, false);
        assert.deepEqual([...res.headers], [['Vary', 'Origin']]);
    });
});

describe('static headers', () => {
    it('puts the preconnect Link on index.html', async () => {
        for (const urlPath of ['/', '/index.html']) {
            const res = await request(urlPath);
            assert.equal(res.headers.link, PRECONNECT_LINK, urlPath);
        }
    });

    it('adds no Vary to assets that are never precompressed', async () => {
        const res = await request('/assets/logo.svg.br');
        assert.equal(res.headers.vary, undefined);
    });
});
