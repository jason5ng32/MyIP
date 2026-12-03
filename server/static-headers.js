// Response headers for frontend-server.js's static layer, shared by
// express.static and server/precompressed-assets.js.
//
// Cache-Control is set per-asset class so the static layer behaves well
// even when no CDN sits in front of it (an edge may set its own browser TTL
// on top of these, so the longer values are upper bounds):
//   - dist/assets/**       Vite-hashed JS/CSS/images — content-addressed → 1y immutable;
//                          JS/CSS also `Vary: Accept-Encoding`, as they may
//                          be served precompressed
//   - dist/fonts/**        non-hashed but essentially never change → 1y immutable
//   - favicons/**          connectivity-target icons → 30d; not hashed,
//                          but a changed icon ships under a new member id
//                          (= new filename), so long caching is safe
//   - non-hashed images    favicon / logos / achievements / … → 7d
//                          (any depth; not content-hashed, so changing one
//                          of these images requires renaming the file)
//   - HTML + manifest +    24h at the edge (s-maxage), zero in browsers — the
//     SEO surfaces         build's postbuild purge evicts them on deploy, so
//                          the TTL only caps drift between deploys and no
//                          browser copy outlives a purge; manifest references
//                          only stable /logos/* paths, so a stale copy never
//                          points at dead assets; under a query the purge
//                          misses (anything but a lone `hl`) they are
//                          no-store (server/edge-cache-query.js)
//   - everything else      (ads.txt, …) → 1h
// index.html also carries the preconnect `Link` header (server/preconnect.js).

import path from 'node:path';
import { isEdgeCacheableQuery } from './edge-cache-query.js';
import { PRECONNECT_LINK } from './preconnect.js';
import { PRECOMPRESS_DIR, isPrecompressible } from '../common/precompress.js';

// Root-level SEO / AI-engine surfaces
const SEO_SURFACES = new Set(['llms.txt', 'llms-full.txt', 'sitemap.xml', 'robots.txt']);

// `(res, filePath) => void` for the files under `distDir`, in express.static's
// `setHeaders` shape.
export const createStaticHeaders = (distDir) => (res, filePath) => {
    const rel = path.relative(distDir, filePath).replaceAll(path.sep, '/');

    if (rel.startsWith('assets/') || rel.startsWith('fonts/')) {
        res.setHeader('Cache-Control', `public, max-age=${24 * 60 * 60 * 365}, immutable`);
        if (rel.startsWith(`${PRECOMPRESS_DIR}/`) && isPrecompressible(rel)) res.vary('Accept-Encoding');
    } else if (rel.startsWith('favicons/')) {
        res.setHeader('Cache-Control', `public, max-age=${30 * 24 * 60 * 60}`);
    } else if (/\.(png|jpg|jpeg|webp|svg|ico)$/i.test(rel)) {
        res.setHeader('Cache-Control', `public, max-age=${7 * 24 * 60 * 60}`);
    } else if (rel.endsWith('.html') || rel === 'manifest.webmanifest' || SEO_SURFACES.has(rel)) {
        res.setHeader('Cache-Control', isEdgeCacheableQuery(res.req.query)
            ? `public, max-age=0, s-maxage=${24 * 60 * 60}, must-revalidate`
            : 'no-store, no-cache, must-revalidate');
        if (rel === 'index.html') res.setHeader('Link', PRECONNECT_LINK);
    } else {
        res.setHeader('Cache-Control', `public, max-age=${60 * 60}`);
    }
};
