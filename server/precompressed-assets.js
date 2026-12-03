// Serves the build's precompressed `/assets/*.{js,css}` variants (.br / .gz,
// written by common/precompress-plugin.js) to clients that accept them;
// mounted ahead of express.static, which serves everything else. The variants
// on disk are indexed once at startup, so a request never stats a file that
// was not there; a missing directory just means none.

import { readdirSync } from 'node:fs';
import path from 'node:path';
import logger from './logger.js';
import { pickEncoding } from './accept-encoding.js';
import { PRECOMPRESS_DIR, PRECOMPRESS_ENCODINGS, isPrecompressible } from '../common/precompress.js';

const PREFIX = `/${PRECOMPRESS_DIR}/`;
const SUFFIXES = new Map(PRECOMPRESS_ENCODINGS.map(({ coding, suffix }) => [coding, suffix]));

// Relative posix paths of the variants under `assetsDir` (`a/b.js.br`).
export const indexPrecompressed = (assetsDir) => {
    let entries;
    try {
        entries = readdirSync(assetsDir, { withFileTypes: true, recursive: true });
    } catch (error) {
        if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return new Set();
        throw error;
    }
    const variants = new Set();
    for (const entry of entries) {
        if (!entry.isFile()) continue;
        const rel = path.relative(assetsDir, path.join(entry.parentPath, entry.name)).replaceAll(path.sep, '/');
        const encoding = PRECOMPRESS_ENCODINGS.find(({ suffix }) => rel.endsWith(suffix));
        if (encoding && isPrecompressible(rel.slice(0, -encoding.suffix.length))) variants.add(rel);
    }
    return variants;
};

// The asset path under `/assets/` a request names, decoded; null when it is
// outside, malformed or tries to leave the directory.
export const assetPathOf = (requestPath) => {
    if (typeof requestPath !== 'string' || !requestPath.startsWith(PREFIX)) return null;
    let rel;
    try {
        rel = decodeURIComponent(requestPath.slice(PREFIX.length));
    } catch {
        return null;
    }
    if (!rel || rel.includes('\0') || rel.includes('\\')) return null;
    if (rel.split('/').some((segment) => segment === '' || segment === '.' || segment === '..')) return null;
    return rel;
};

// The response headers a variant may carry before its body starts: ours,
// the static layer's and send's.
const VARIANT_HEADERS = ['Cache-Control', 'Vary', 'Content-Encoding', 'Content-Type',
    'ETag', 'Last-Modified', 'Content-Length', 'Accept-Ranges'];

// `VARIANT_HEADERS` as `res` holds them now.
export const snapshotHeaders = (res) =>
    new Map(VARIANT_HEADERS.map((name) => [name, res.getHeader(name)]));

// The `res.sendFile` callback: a failure after the headers went out ends the
// response; one before restores the headers from `saved` and hands the
// request on, so the static layer answers it from scratch.
export const onVariantSent = (res, next, saved) => (error) => {
    if (!error) return;
    if (res.headersSent) {
        res.destroy();
        return;
    }
    for (const [name, value] of saved) {
        if (value === undefined) res.removeHeader(name);
        else res.setHeader(name, value);
    }
    next();
};

// Middleware over `<root>/assets`; `setHeaders(res, filePath)` is the static
// layer's, called with the uncompressed file's path.
export const precompressedAssets = ({ root, setHeaders }) => {
    const assetsDir = path.join(root, PRECOMPRESS_DIR);
    const variants = indexPrecompressed(assetsDir);
    const counts = PRECOMPRESS_ENCODINGS
        .map(({ coding, suffix }) => `${[...variants].filter((rel) => rel.endsWith(suffix)).length} ${coding}`);
    logger.info(`📦 Precompressed assets indexed: ${counts.join(', ')}`);

    return (req, res, next) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') return next();
        if (req.headers.range) return next();
        const rel = assetPathOf(req.path);
        if (!rel || !isPrecompressible(rel)) return next();

        const available = PRECOMPRESS_ENCODINGS
            .filter(({ suffix }) => variants.has(rel + suffix))
            .map(({ coding }) => coding);
        const coding = pickEncoding(req.headers['accept-encoding'], available);
        if (!coding) return next();

        const filePath = path.join(assetsDir, ...rel.split('/'));
        const saved = snapshotHeaders(res);
        setHeaders(res, filePath);
        res.vary('Accept-Encoding');
        res.type(path.extname(rel));
        res.setHeader('Content-Encoding', coding);
        res.sendFile(rel + SUFFIXES.get(coding), {
            root: assetsDir,
            acceptRanges: false,
            cacheControl: false,
        }, onVariantSent(res, next, saved));
    };
};
