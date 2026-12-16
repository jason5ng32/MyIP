// Connection parameters between this browser and a public test endpoint,
// read from its trace (parsed by utils/ip/parse-trace.js).

import { parseTrace } from '../../ip/parse-trace.js';

// HTTP version and SNI reflect the endpoint's setup, not the browser, so they stay out.
const TRACE_FIELDS = ['tls', 'kex'];

/**
 * The connection fields of a trace body: { tls, kex }, each a
 * string or null; null when the body is no trace (an HTML fallback, an
 * error page) or carries none of them.
 */
export const readConnectionTrace = (text) => {
    if (typeof text !== 'string' || text.trimStart().startsWith('<')) return null;
    const fields = parseTrace(text);
    const picked = Object.fromEntries(TRACE_FIELDS.map((key) => [key, fields[key] || null]));
    return TRACE_FIELDS.some((key) => picked[key]) ? picked : null;
};

/**
 * Label for a key-exchange group name: 'pq' for ML-KEM hybrids, 'pqDraft'
 * for the pre-standard Kyber ones, null otherwise (shown as the raw name).
 */
export const keyExchangeKind = (kex) => {
    const name = String(kex ?? '');
    if (/mlkem/i.test(name)) return 'pq';
    if (/kyber/i.test(name)) return 'pqDraft';
    return null;
};

// "TLSv1.3" → "1.3"; other shapes as reported.
export const formatTlsVersion = (tls) => {
    if (typeof tls !== 'string' || !tls) return null;
    return tls.match(/^TLSv(\d+(?:\.\d+)*)$/i)?.[1] ?? tls;
};
