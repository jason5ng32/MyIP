// The build's precompression (common/precompress.js skip rules,
// common/precompress-plugin.js over a temporary output directory).

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import {
    PRECOMPRESS_MIN_BYTES,
    isPrecompressible,
    keepsCompressed,
    shouldPrecompress,
} from '../common/precompress.js';
import { precompressAssets, precompressPlugin } from '../common/precompress-plugin.js';

describe('precompress skip rules', () => {
    it('covers JS and CSS only, never maps or variants', () => {
        assert.ok(isPrecompressible('assets/index-abc.js'));
        assert.ok(isPrecompressible('assets/index-abc.CSS'));
        for (const name of ['assets/index-abc.js.map', 'assets/a.js.br', 'assets/a.css.gz', 'assets/a.woff2',
            'assets/a.svg', 'assets/js', 'assets.js/readme']) {
            assert.equal(isPrecompressible(name), false, name);
        }
    });

    it('skips files under the size floor', () => {
        assert.equal(shouldPrecompress('a.js', PRECOMPRESS_MIN_BYTES - 1), false);
        assert.equal(shouldPrecompress('a.js', PRECOMPRESS_MIN_BYTES), true);
        assert.equal(shouldPrecompress('a.map', 1e6), false);
    });

    it('keeps a variant only when it is smaller', () => {
        assert.equal(keepsCompressed(2000, 1999), true);
        assert.equal(keepsCompressed(2000, 2000), false);
        assert.equal(keepsCompressed(2000, 2400), false);
    });
});

describe('precompressAssets', () => {
    let outDir;
    const text = 'export const greeting = "hello world";\n'.repeat(200);
    const random = randomBytes(4096);

    before(async () => {
        outDir = mkdtempSync(path.join(tmpdir(), 'myip-precompress-'));
        mkdirSync(path.join(outDir, 'assets', 'nested'), { recursive: true });
        writeFileSync(path.join(outDir, 'assets', 'big.js'), text);
        writeFileSync(path.join(outDir, 'assets', 'nested', 'style.css'), text);
        writeFileSync(path.join(outDir, 'assets', 'big.js.map'), text);
        writeFileSync(path.join(outDir, 'assets', 'tiny.js'), 'export {};');
        writeFileSync(path.join(outDir, 'assets', 'noise.js'), random);
        writeFileSync(path.join(outDir, 'assets', 'noise.js.br'), 'stale');
        writeFileSync(path.join(outDir, 'index.js'), text);
        await precompressAssets(outDir);
    });

    after(() => rmSync(outDir, { recursive: true, force: true }));

    const at = (...parts) => path.join(outDir, ...parts);

    it('writes decodable .br and .gz beside large JS / CSS', () => {
        assert.equal(zlib.brotliDecompressSync(readFileSync(at('assets', 'big.js.br'))).toString(), text);
        assert.equal(zlib.gunzipSync(readFileSync(at('assets', 'big.js.gz'))).toString(), text);
        assert.ok(existsSync(at('assets', 'nested', 'style.css.br')));
        assert.ok(existsSync(at('assets', 'nested', 'style.css.gz')));
    });

    it('leaves maps, small files and files outside assets/ alone', () => {
        assert.equal(existsSync(at('assets', 'big.js.map.br')), false);
        assert.equal(existsSync(at('assets', 'tiny.js.br')), false);
        assert.equal(existsSync(at('index.js.br')), false);
    });

    it('drops variants that do not shrink the file', () => {
        assert.equal(existsSync(at('assets', 'noise.js.br')), false);
        assert.equal(existsSync(at('assets', 'noise.js.gz')), false);
    });

    it('reports nothing for a missing assets directory', async () => {
        const empty = mkdtempSync(path.join(tmpdir(), 'myip-precompress-empty-'));
        try {
            const stats = await precompressAssets(empty);
            assert.equal(stats.files, 0);
        } finally {
            rmSync(empty, { recursive: true, force: true });
        }
    });
});

describe('precompressPlugin', () => {
    it('runs at build only, after the bundle is written, in the resolved outDir', async () => {
        const plugin = precompressPlugin();
        assert.equal(plugin.apply, 'build');
        assert.equal(plugin.writeBundle.order, 'post');

        const outDir = mkdtempSync(path.join(tmpdir(), 'myip-precompress-plugin-'));
        try {
            mkdirSync(path.join(outDir, 'assets'));
            writeFileSync(path.join(outDir, 'assets', 'a.js'), 'let a = 1;\n'.repeat(300));
            const lines = [];
            plugin.configResolved({ root: '/', build: { outDir }, logger: { info: (line) => lines.push(line) } });
            await plugin.writeBundle.handler({});
            assert.ok(existsSync(path.join(outDir, 'assets', 'a.js.br')));
            assert.match(lines[0], /^precompress: 1 files/);
        } finally {
            rmSync(outDir, { recursive: true, force: true });
        }
    });
});
