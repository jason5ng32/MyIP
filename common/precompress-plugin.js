// Build-only Vite plugin: once the bundle is written, stores a brotli (.br)
// and a gzip (.gz) copy beside every large enough JS / CSS file under the
// output directory's `assets/`, for server/precompressed-assets.js to serve.
// Source maps are never touched. Skip rules: common/precompress.js.

import { promisify } from 'node:util';
import { availableParallelism } from 'node:os';
import { readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import {
    PRECOMPRESS_DIR,
    PRECOMPRESS_ENCODINGS,
    keepsCompressed,
    shouldPrecompress,
} from './precompress.js';

const brotliCompress = promisify(zlib.brotliCompress);
const gzip = promisify(zlib.gzip);

const COMPRESSORS = {
    br: (buffer) => brotliCompress(buffer, {
        params: {
            [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_TEXT,
            [zlib.constants.BROTLI_PARAM_QUALITY]: 11,
            [zlib.constants.BROTLI_PARAM_SIZE_HINT]: buffer.length,
        },
    }),
    gzip: (buffer) => gzip(buffer, { level: 9 }),
};

// Every file under `dir`, recursively; none when it does not exist.
const listFiles = async (dir) => {
    let entries;
    try {
        entries = await readdir(dir, { withFileTypes: true, recursive: true });
    } catch (error) {
        if (error.code === 'ENOENT') return [];
        throw error;
    }
    return entries.filter((entry) => entry.isFile()).map((entry) => path.join(entry.parentPath, entry.name));
};

// Runs `task` over `items`, at most `limit` at a time.
const runPool = async (items, limit, task) => {
    let next = 0;
    const worker = async () => {
        while (next < items.length) await task(items[next++]);
    };
    await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
};

// Compresses one file into each encoding; a variant not smaller than the
// original is not written (and a leftover one is removed).
const compressFile = async (file, stats) => {
    const original = await readFile(file);
    if (!shouldPrecompress(file, original.length)) return;
    stats.files += 1;
    stats.originalBytes += original.length;
    for (const { coding, suffix } of PRECOMPRESS_ENCODINGS) {
        const compressed = await COMPRESSORS[coding](original);
        if (keepsCompressed(original.length, compressed.length)) {
            await writeFile(file + suffix, compressed);
            stats[coding].count += 1;
            stats[coding].bytes += compressed.length;
        } else {
            await rm(file + suffix, { force: true });
        }
    }
};

// Precompresses `<outDir>/assets/**/*.{js,css}`; returns what it wrote.
export const precompressAssets = async (outDir) => {
    const started = performance.now();
    const stats = { files: 0, originalBytes: 0, br: { count: 0, bytes: 0 }, gzip: { count: 0, bytes: 0 }, ms: 0 };
    const files = (await listFiles(path.join(outDir, PRECOMPRESS_DIR)))
        .filter((file) => shouldPrecompress(file, Infinity));
    await runPool(files, availableParallelism(), (file) => compressFile(file, stats));
    stats.ms = Math.round(performance.now() - started);
    return stats;
};

const kib = (bytes) => `${(bytes / 1024).toFixed(1)} KiB`;

export const precompressPlugin = () => {
    let outDir;
    let logger;
    return {
        name: 'myip:precompress',
        apply: 'build',
        configResolved(config) {
            outDir = path.resolve(config.root, config.build.outDir);
            logger = config.logger;
        },
        writeBundle: {
            sequential: true,
            order: 'post',
            async handler(outputOptions) {
                const stats = await precompressAssets(outputOptions.dir ?? outDir);
                logger?.info(`precompress: ${stats.files} files, ${kib(stats.originalBytes)} → `
                    + `br ${kib(stats.br.bytes)} (${stats.br.count}), gzip ${kib(stats.gzip.bytes)} (${stats.gzip.count}) `
                    + `in ${stats.ms} ms`);
            },
        },
    };
};
