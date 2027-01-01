// /api/ooni-blocking — per-country blocking view for a domain over the last
// 30 days, built from OONI's open aggregation API (web_connectivity test,
// probe_cc × blocking_type axes). Powers the default view of the frontend
// CensorshipCheck tool; classification lives in server/ooni-blocking.js.
//
// OONI matches `domain` against the exact tested hostname, so a single query
// misses most of the dataset (e.g. `bbc.com` has ~6 rows while `www.bbc.com`
// has 152 countries). We query the apex and www. variants in parallel and
// merge; one variant failing only degrades the merge, marked `partial` and
// never edge-cached. Both failing is a 500, and so is one failing while the
// other has no rows: that is not "no data".
//
// OONI_TIMEOUT_MS covers the whole answer, retries and bodies included. The
// quicker variant never cuts the other short: it is often the one with next to
// no data (wikipedia.org: 6 countries, www.wikipedia.org: 140).
//
// The date window is computed server-side and aligned to UTC days so the
// cache key (the URL) stays stable within a day — the route is wrapped in
// `cacheable()` and CF absorbs repeat lookups of popular domains.

import { fetchUpstream } from '../common/fetch-with-timeout.js';
import { classifyOoniCountries, OONI_WINDOW_DAYS } from '../server/ooni-blocking.js';
import logger from '../server/logger.js';

const OONI_AGGREGATION_URL = 'https://api.ooni.io/api/v1/aggregation';

// The frontend waits longer than this (OONI_REQUEST_TIMEOUT_MS).
export const OONI_TIMEOUT_MS = 12_000;

// The route's cacheIf (backend-server.js).
export const isCompleteOoniAnswer = (body) => !body.partial;

const utcDay = (date) => date.toISOString().slice(0, 10);

const fetchAggregationOnce = async (hostname, since, until, signal) => {
    const params = new URLSearchParams({
        domain: hostname,
        test_name: 'web_connectivity',
        since,
        until,
        axis_x: 'probe_cc',
        axis_y: 'blocking_type',
    });
    const response = await fetchUpstream(`${OONI_AGGREGATION_URL}?${params}`, { timeoutMs: OONI_TIMEOUT_MS, signal });
    if (!response.ok) {
        throw new Error(`OONI aggregation responded with status ${response.status}`);
    }
    const data = await response.json();
    return Array.isArray(data.result) ? data.result : [];
};

// OONI's API intermittently throws 5xx under load. Those fail fast, so one
// immediate retry usually rides out the blip, within the time left. A variant
// out of time is not retried, and its error says so.
const fetchAggregation = async (hostname, since, until, signal) => {
    try {
        return await fetchAggregationOnce(hostname, since, until, signal)
            .catch((err) => {
                if (signal.aborted || err.name === 'AbortError') throw err;
                return fetchAggregationOnce(hostname, since, until, signal);
            });
    } catch (err) {
        if (!signal.aborted) throw err;
        throw Object.assign(new Error('Timed out: api.ooni.io'), { name: 'AbortError' });
    }
};

// Query every variant under the shared time limit; settled results, in order.
const fetchVariants = async (variants, since, until) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), OONI_TIMEOUT_MS);
    try {
        return await Promise.allSettled(variants.map((v) => fetchAggregation(v, since, until, controller.signal)));
    } finally {
        clearTimeout(timer);
    }
};

export default async (req, res) => {
    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Method Not Allowed' });
    }

    // Presence, shape and lowercasing guaranteed by requireValidDomain.
    const domain = req.query.domain;
    const apex = domain.replace(/^www\./, '');
    const variants = [...new Set([apex, `www.${apex}`])];

    const now = new Date();
    const until = utcDay(now);
    const since = utcDay(new Date(now.getTime() - OONI_WINDOW_DAYS * 24 * 60 * 60 * 1000));

    try {
        const settled = await fetchVariants(variants, since, until);
        const rows = settled.flatMap((s) => s.value ?? []);
        const failedIdx = settled.findIndex((s) => s.status === 'rejected');
        if (failedIdx >= 0) {
            const { reason } = settled[failedIdx];
            if (rows.length === 0) throw reason;
            logger.warn({ err: reason, domain, variant: variants[failedIdx] }, 'ooni-blocking: one hostname variant query failed, serving partial merge');
        }
        res.json({
            domain: apex,
            since,
            until,
            countries: classifyOoniCountries(rows),
            ...(failedIdx >= 0 && { partial: true }),
        });
    } catch (error) {
        logger.error({ err: error, domain }, 'ooni-blocking handler failed');
        res.status(500).json({ error: error.message });
    }
};
