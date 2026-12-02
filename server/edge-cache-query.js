// Whether a static-layer page with this query string may live at the edge
// (frontend-server.js). The CDN keys on the full URL, and a deploy purges a
// fixed list (scripts/purge-index-cache.js): the bare URLs and their `?hl=`
// variants. A page under any other query (`?about=`, `?utm_source=`, …)
// would outlive the deploy and point at asset hashes that no longer exist,
// so it is served no-store instead.

export const isEdgeCacheableQuery = (query = {}) => {
    const names = Object.keys(query);
    if (names.length === 0) return true;
    return names.length === 1 && names[0] === 'hl' && typeof query.hl === 'string';
};
