// Cloudflare Radar data layer behind the single /api/cfradar route. Each
// RADAR_VIEWS entry is one `?view=` value: the guard middlewares that
// validate/normalize its query params (reused from server/guards.js), the
// edge-cache TTL the route middleware in backend-server.js applies, and the
// fetch function that produces the response payload. api/cf-radar.js
// dispatches over this registry — adding Radar data means one view function
// plus one registry row here, never a new route.
//
// A view may answer despite failed upstream calls (asn: some segments) or
// with local lookups left undone (bgp-prefixes: countries MaxMind couldn't
// answer). It then
// registers the payload via markPartial; the route's cache middleware asks
// isCompleteRadarAnswer and serves such an answer without edge-caching it.
// The payload itself is unchanged.
//
// The outages view is the exception to fetch-per-request: cold Radar queries
// outrun the request timeout, so a 30-minute background poll keeps the feed
// in memory; a request that finds it empty fills it on demand.

import { fetchUpstream } from '../common/fetch-with-timeout.js';
import { requireValidASN, requireValidCountry } from './guards.js';
import { lookupCountryRange } from './datasets/maxmind-service.js';
import { parseCidr, formatIPv4 } from '../common/ip-math.js';
import logger from './logger.js';
import { withCronMonitor } from './sentry-cron.js';

// -- shared Radar client ----------------------------------------------------

// CLOUDFLARE_API is the pre-rename spelling — keep reading it so existing
// deployments don't lose the key on upgrade.
export const hasRadarApiKey = () =>
    Boolean(process.env.CLOUDFLARE_API_KEY || process.env.CLOUDFLARE_API);

// Cold Radar queries routinely run past fetchUpstream's 8 s default; a
// caller's `init.timeoutMs` still wins (the outage poll allows more).
export const RADAR_TIMEOUT_MS = 12 * 1000;

// `init` passes through to fetchUpstream.
export async function fetchFromCloudflare(endpoint, init = {}) {
    const url = `https://api.cloudflare.com/client/v4${endpoint}`;
    const response = await fetchUpstream(url, {
        timeoutMs: RADAR_TIMEOUT_MS,
        ...init,
        headers: {
            'Authorization': `Bearer ${process.env.CLOUDFLARE_API_KEY || process.env.CLOUDFLARE_API}`,
            'Content-Type': 'application/json',
        },
    });
    // Outage pages come back as HTML — fail on status instead of JSON.parse.
    if (!response.ok) {
        throw Object.assign(new Error(`Cloudflare Radar responded ${response.status}`), { status: response.status });
    }
    return response.json();
}

// Payloads served despite failed upstream calls (see the header). Keyed by
// object identity, so nothing leaks into the JSON.
const partialAnswers = new WeakSet();
const markPartial = (body) => {
    partialAnswers.add(body);
    return body;
};
export const isCompleteRadarAnswer = (body) => !partialAnswers.has(body);

// -- view: asn — per-ASN entity info + 7d HTTP traffic profile --------------

// The Radar segments backing one response, keyed by the field name
// cleanUpResponseData expects. Prefix and relationship counts live in the
// ASN Profile (pfx2as list, CAIDA graph), not here.
const SEGMENTS = {
    asnInfo: (asn) => `/radar/entities/asns/${asn}`,
    ipVersion: (asn) => `/radar/http/summary/ip_version?asn=${asn}&dateRange=7d`,
    httpProtocol: (asn) => `/radar/http/summary/http_protocol?asn=${asn}&dateRange=7d`,
    deviceType: (asn) => `/radar/http/summary/device_type?asn=${asn}&dateRange=7d`,
    botType: (asn) => `/radar/http/summary/bot_class?asn=${asn}&dateRange=7d`,
    quality: (asn) => `/radar/quality/speed/summary?asn=${asn}`,
};

// Fetch all segments in parallel. A failed segment is dropped rather than
// failing the whole response — cleanUpResponseData / filterData already
// tolerate sparse data (small ASNs), so partial results degrade to missing
// fields. Only a full wipe-out is an error (loadAsnSummary throws).
const getAllASNData = async (asn) => {
    const names = Object.keys(SEGMENTS);
    const settled = await Promise.allSettled(names.map((name) => fetchFromCloudflare(SEGMENTS[name](asn))));
    const data = {};
    const failed = [];
    settled.forEach((result, i) => {
        if (result.status === 'fulfilled') {
            data[names[i]] = result.value;
        } else if (result.reason?.status !== 404) {
            // A 404 is Radar's "no such AS" — an empty answer, not a fault.
            failed.push({ name: names[i], reason: result.reason });
        }
    });
    return { data, failed };
};

// Clean up Cloudflare Radar return data to uniform field names.
// Optional-chaining everywhere because CF Radar returns sparse data for
// small / private / new ASNs (e.g. AS64512 is in the RFC 6996 private range
// and has no info at all; many smaller ASNs have asn info but no traffic
// summaries). Missing fields fall through as undefined and get stripped
// downstream in filterData via the NaN check.
function cleanUpResponseData(data) {
    return {
        asnName: data.asnInfo?.result?.asn?.name,
        asnCountryCode: data.asnInfo?.result?.asn?.country,
        asnOrgName: data.asnInfo?.result?.asn?.orgName,
        estimatedUsers: data.asnInfo?.result?.asn?.estimatedUsers?.estimatedUsers,
        IPv4_Pct: data.ipVersion?.result?.summary_0?.IPv4,
        IPv6_Pct: data.ipVersion?.result?.summary_0?.IPv6,
        HTTP_Pct: data.httpProtocol?.result?.summary_0?.http,
        HTTPS_Pct: data.httpProtocol?.result?.summary_0?.https,
        Desktop_Pct: data.deviceType?.result?.summary_0?.desktop,
        Mobile_Pct: data.deviceType?.result?.summary_0?.mobile,
        Bot_Pct: data.botType?.result?.summary_0?.bot,
        Human_Pct: data.botType?.result?.summary_0?.human,
        speedDownload: data.quality?.result?.summary_0?.bandwidthDownload,
        speedUpload: data.quality?.result?.summary_0?.bandwidthUpload,
        latency: data.quality?.result?.summary_0?.latencyIdle,
        jitter: data.quality?.result?.summary_0?.jitterIdle,
    };
}

// Format output; a missing value parses to NaN, which filterData drops.
function formatData(data) {
    const { asnName, asnCountryCode, asnOrgName, estimatedUsers, IPv4_Pct, IPv6_Pct, HTTP_Pct, HTTPS_Pct, Desktop_Pct, Mobile_Pct, Bot_Pct, Human_Pct, speedDownload, speedUpload, latency, jitter } = data;
    return {
        asnName,
        asnCountryCode,
        asnOrgName,
        estimatedUsers: parseFloat(estimatedUsers).toLocaleString(),
        speedDownload: `${parseFloat(speedDownload).toFixed(1)} Mbps`,
        speedUpload: `${parseFloat(speedUpload).toFixed(1)} Mbps`,
        latency: `${Math.round(parseFloat(latency))} ms`,
        jitter: `${parseFloat(jitter).toFixed(1)} ms`,
        IPv4_Pct: `${parseFloat(IPv4_Pct).toFixed(2)}%`,
        IPv6_Pct: `${parseFloat(IPv6_Pct).toFixed(2)}%`,
        HTTP_Pct: `${parseFloat(HTTP_Pct).toFixed(2)}%`,
        HTTPS_Pct: `${parseFloat(HTTPS_Pct).toFixed(2)}%`,
        Desktop_Pct: `${parseFloat(Desktop_Pct).toFixed(2)}%`,
        Mobile_Pct: `${parseFloat(Mobile_Pct).toFixed(2)}%`,
        Bot_Pct: `${parseFloat(Bot_Pct).toFixed(2)}%`,
        Human_Pct: `${parseFloat(Human_Pct).toFixed(2)}%`,
    };
}

// Filter out non-existent fields — a missing upstream value formats into a
// string leading with "NaN" whatever unit suffix it carries.
function filterData(data) {
    for (const key in data) {
        if (String(data[key]).startsWith('NaN')) {
            delete data[key];
        }
    }
    return data;
}

// Settled segment payloads → response body. Exported for tests.
export const shapeAsnProfile = (data) => filterData(formatData(cleanUpResponseData(data)));

// One AS's summary, for the asn view and /api/asn-profile:
//   summary         the view's payload
//   failedSegments  names of the segments that failed; [] = complete
// Throws when every segment failed.
export const loadAsnSummary = async (asn) => {
    const { data, failed } = await getAllASNData(asn);
    if (failed.length === Object.keys(SEGMENTS).length) {
        throw failed[0].reason instanceof Error
            ? failed[0].reason
            : new Error('all Radar segments failed');
    }
    if (failed.length > 0) {
        logger.warn({ err: failed[0].reason, asn, segments: failed.map((f) => f.name) }, 'cf-radar: partial Radar segment failure');
    }
    return { summary: shapeAsnProfile(data), failedSegments: failed.map((f) => f.name) };
};

// Partial summaries are served but not edge-cached.
const fetchAsnProfile = async ({ asn }) => {
    const { summary, failedSegments } = await loadAsnSummary(asn);
    return failedSegments.length > 0 ? markPartial(summary) : summary;
};

// -- view: bgp-prefixes — announced prefixes + IPv4 country footprint -------

// Per-prefix origination list from Radar's pfx2as. One row per announced
// prefix (v4/v6 mixed): rpki passes through Radar's validation verdict
// (Valid / Invalid / Unknown), peers is how many route collectors carry the
// route. A result without a `prefix_origins` array throws: only a real empty
// list means "originates nothing". Exported for tests.
export const normalizePrefixOrigins = (result) => {
    if (!Array.isArray(result?.prefix_origins)) throw new Error('malformed pfx2as payload');
    return result.prefix_origins.map((row) => ({
        prefix: row.prefix,
        rpki: row.rpki_validation,
        peers: row.peer_count ?? 0,
    }));
};

const GEO_TOP = 50;              // countries in the response
// Hard cap on MaxMind lookups per request (~0.3 s). Every uncovered prefix
// costs at least one, so this bounds the walk however many Radar returns.
const GEO_LOOKUP_BUDGET = 100000;

// Share of the ASN's announced IPv4 addresses per geolocated country, largest
// first. v4-only and address-weighted (a /16 counts 256× a /24); prefixes
// covered by another announced prefix are skipped so a covering route plus
// its more-specifics isn't counted twice. Each prefix is walked one MaxMind
// network at a time, so one spanning several countries is split among them.
// Shares are of the addresses that resolved to a country.
// `lookupRange(ip) → { country, prefixLength } | null` is injected so tests
// need no MaxMind database; null = no answer (no database, or the lookup
// failed), unlike an address MaxMind places nowhere ({ country: null }).
// Resolves { shares, complete }: a null answer or the budget ending the walk
// gives { shares: [], complete: false } — shares over part of the space
// would read as the whole distribution — and the caller must not cache it.
// Exported for tests.
export const buildCountryShares = (prefixes, lookupRange) => {
    const blocks = (prefixes || [])
        .map((row) => parseCidr(row?.prefix))
        .filter((cidr) => cidr?.family === 4)
        .map((cidr) => ({ start: cidr.network, size: 2n ** BigInt(32 - cidr.prefix) }))
        .sort((a, b) => (a.start === b.start ? Number(b.size - a.size) : (a.start < b.start ? -1 : 1)));

    const weightByCountry = new Map();
    let total = 0;
    let coveredUntil = -1n;
    let budget = GEO_LOOKUP_BUDGET;
    for (const { start, size } of blocks) {
        // CIDR blocks nest or are disjoint: starting inside the last kept
        // block means being inside it.
        if (start <= coveredUntil) continue;
        coveredUntil = start + size - 1n;
        // IPv4 fits a Number. Each lookup answers for the aligned network
        // holding the cursor.
        const stop = Number(start + size);
        let cursor = Number(start);
        while (cursor < stop) {
            if (budget-- <= 0) return { shares: [], complete: false };
            const hit = lookupRange(formatIPv4(BigInt(cursor)));
            if (!hit) return { shares: [], complete: false };
            const networkSize = 2 ** (32 - hit.prefixLength);
            const next = (Math.floor(cursor / networkSize) + 1) * networkSize;
            const weight = Math.min(next, stop) - cursor;
            if (hit.country) {
                weightByCountry.set(hit.country, (weightByCountry.get(hit.country) || 0) + weight);
                total += weight;
            }
            cursor = next;
        }
    }
    if (!total) return { shares: [], complete: true };
    const shares = [...weightByCountry.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, GEO_TOP)
        .map(([country, weight]) => ({ country, share: Math.round((weight / total) * 10000) / 10000 }))
        .filter((row) => row.share > 0);
    return { shares, complete: true };
};

// `lookupRange` is injectable for tests.
const fetchBgpPrefixes = async ({ asn }, { lookupRange = lookupCountryRange } = {}) => {
    const json = await fetchFromCloudflare(`/radar/bgp/routes/pfx2as?origin=${asn}`);
    // An ASN originating nothing is a valid, cacheable answer: both lists
    // empty. A malformed result throws (500 here, `error` in the profile).
    const prefixes = normalizePrefixOrigins(json?.result);
    const { shares, complete } = buildCountryShares(prefixes, lookupRange);
    // Countries MaxMind couldn't fully work out (no database, a failed
    // lookup, the budget) are served, never cached. No IPv4 prefixes means
    // no lookups: complete, and cacheable.
    const body = { prefixes, countries: shares };
    return complete ? body : markPartial(body);
};

// -- view: country-traffic — country online-activity heatmap ----------------

// Aggregates Radar's hourly HTTP-requests timeseries (requests track people
// being online better than NetFlows bytes) into a Monday-first 7×24
// weekday/hour matrix. Country-level on purpose: global ASNs have no single
// diurnal rhythm, and ~250 cache keys let the 30-day edge cache absorb
// nearly every request.
//
// 28d × 1h ≈ 4 samples per weekday/hour cell — one week alone would let a
// single holiday skew the heatmap.
const seriesEndpoint = (country, humanOnly) =>
    `/radar/http/timeseries?location=${country}${humanOnly ? '&botClass=LIKELY_HUMAN' : ''}&dateRange=28d&aggInterval=1h`;

// Mean of Radar's MIN0_MAX-normalized values per weekday/hour cell, re-scaled
// so the busiest cell is 1. Stays in UTC — the response is edge-cached across
// timezones, so the frontend does the hour rotation. Null when the series
// covers less than a full week of hourly points. Exported for tests.
export const buildTrafficMatrix = (serie) => {
    const timestamps = serie?.timestamps;
    const values = serie?.values;
    if (!Array.isArray(timestamps) || !Array.isArray(values)) return null;

    const sums = Array.from({ length: 7 }, () => new Array(24).fill(0));
    const counts = Array.from({ length: 7 }, () => new Array(24).fill(0));
    let usable = 0;
    timestamps.forEach((ts, i) => {
        const value = parseFloat(values[i]);
        const ms = Date.parse(ts);
        if (!Number.isFinite(value) || !Number.isFinite(ms)) return;
        const date = new Date(ms);
        const day = (date.getUTCDay() + 6) % 7; // getUTCDay is Sunday-first
        sums[day][date.getUTCHours()] += value;
        counts[day][date.getUTCHours()] += 1;
        usable += 1;
    });
    if (usable < 7 * 24) return null;

    const means = sums.map((row, d) => row.map((sum, h) => (counts[d][h] ? sum / counts[d][h] : 0)));
    const max = Math.max(...means.flat());
    if (max <= 0) return null;
    return means.map((row) => row.map((v) => Math.round((v / max) * 1000) / 1000));
};

const fetchCountryTraffic = async (query) => {
    // Strict '1' keeps the cache key space to two variants per country.
    const humanOnly = query.human === '1';
    const json = await fetchFromCloudflare(seriesEndpoint(query.country, humanOnly));
    // null (no usable series) is a valid, cacheable answer.
    return { trafficMatrix: buildTrafficMatrix(json?.result?.serie_0) };
};

// -- view: outages — global internet disruption feed for the Pulse panel ---

// Merges three Radar sources into one recent-events list:
//   - /radar/annotations/outages   (manually verified outages, with a cause)
//   - /radar/traffic_anomalies     (auto-detected drops, all statuses)
//   - /radar/bgp/hijacks/events    (BGP hijack detections, the notable few)
// A verified anomaly is often promoted to an outage entry for the same event,
// so anomalies that match an outage's subject and start time are dropped;
// hijacks are never matched against either.
// A subject is a location, an ASN, or an origin (a cloud region such as
// "Google Cloud europe-west2"); an event with none of them and no text has
// nothing to show and is dropped too (Radar files bare stub annotations).

const DATE_RANGE = '30d';
const MAX_EVENTS = 30;
// An anomaly counts as a duplicate of an outage when they share a subject
// (location, ASN or origin) and start within this window of each other.
const DEDUPE_WINDOW_MS = 24 * 60 * 60 * 1000;

// All kinds normalize to one flat shape; kind-only fields stay null on the
// others. `endDate: null` means the event is still ongoing. Exported for tests.
export const normalizeOutages = (annotations) => annotations.map((entry) => ({
    kind: 'outage',
    id: `o-${entry.id}`,
    startDate: entry.startDate,
    endDate: entry.endDate || null,
    locations: (entry.locationsDetails || []).map((loc) => loc.code),
    asns: (entry.asnsDetails || []).map((detail) => ({ asn: Number(detail.asn), name: detail.name })),
    origins: (entry.originsDetails || []).map((detail) => ({ id: detail.origin, name: detail.name })),
    cause: entry.outage?.outageCause || 'UNKNOWN',
    level: entry.outage?.outageType || null,
    description: entry.description || null,
    scope: entry.scope || null,
    linkedUrl: entry.linkedUrl || null,
}));

// Anomaly statuses hidden from the feed. Live data carries values beyond the
// documented VERIFIED/UNVERIFIED pair (e.g. TP = third-party confirmed), so
// this is a blocklist, not an allowlist. Empty today — every status ships;
// add 'UNVERIFIED' here to restrict the feed to confirmed events only.
const EXCLUDED_ANOMALY_STATUSES = new Set([]);

export const normalizeAnomalies = (anomalies) => anomalies
    .filter((entry) => !EXCLUDED_ANOMALY_STATUSES.has(entry.status))
    .map((entry) => ({
        kind: 'anomaly',
        id: `a-${entry.uuid}`,
        startDate: entry.startDate,
        endDate: entry.endDate || null,
        locations: entry.locationDetails?.code ? [entry.locationDetails.code] : [],
        asns: entry.asnDetails?.asn
            ? [{ asn: Number(entry.asnDetails.asn), name: entry.asnDetails.name }]
            : [],
        origins: entry.originDetails?.origin
            ? [{ id: entry.originDetails.origin, name: entry.originDetails.name }]
            : [],
        cause: null,
        level: null,
        description: null,
        scope: null,
        linkedUrl: null,
    }));

// Hijacks: the outages' window, at most 5 of the most-seen notable ones,
// each listing up to 3 of its prefixes. One page holds a 30-day window at
// the confidence floor (a few hundred rows); a longer one is marked partial.
const HIJACK_LIMIT = 5;
const HIJACK_PREFIXES_SHOWN = 3;
const HIJACK_PAGE = 1000;

// Notable thresholds: confidence (Radar's bands: 8+ high), how many
// route-collector peers saw it, and no sibling pair — two ASes of one
// organization trading a prefix is not a hijack. Radar tags some siblings
// (asrel_sibling_origins); others only show in the org names (Charter
// Communications Inc / LLC).
export const HIJACK_THRESHOLDS = Object.freeze({
    minConfidence: 12,
    minPeers: 10,
});
const SIBLING_TAG = 'asrel_sibling_origins';

// Legal-form words dropped from the end of an org name before comparing.
const LEGAL_FORMS = new Set([
    'inc', 'incorporated', 'llc', 'ltd', 'limited', 'ltda', 'corp', 'corporation', 'co',
    'company', 'gmbh', 'ag', 'sa', 'sas', 'sarl', 'srl', 'spa', 'sl', 'bv', 'nv', 'plc',
    'pty', 'lp', 'llp', 'ab', 'oy', 'as', 'kk', 'jsc', 'pjsc', 'ooo', 'sro', 'kft',
]);
const orgKey = (name) => {
    const words = String(name || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ');
    while (words.length > 1 && LEGAL_FORMS.has(words.at(-1))) words.pop();
    return words.join(' ');
};

// Same organization by name once legal forms are dropped. Exported for tests.
export const isSameOrganization = (a, b) => {
    const keyA = orgKey(a);
    return keyA !== '' && keyA === orgKey(b);
};

// Radar's BGP timestamps are UTC without a zone designator. → ISO string,
// or null when unparseable. Exported for tests.
export const parseRadarUtc = (ts) => {
    if (typeof ts !== 'string' || !ts) return null;
    const ms = Date.parse(/(Z|[+-]\d\d:?\d\d)$/.test(ts) ? ts : `${ts}Z`);
    return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
};

// ASN → org name from a BGP result's asn_info. Exported for tests.
export const orgNames = (asnInfo) => new Map((asnInfo || []).map((row) => [Number(row?.asn), row?.org_name || null]));

const isNotableHijack = (e, names) => (e?.confidence_score ?? 0) >= HIJACK_THRESHOLDS.minConfidence
    && (e?.peer_ip_count ?? 0) >= HIJACK_THRESHOLDS.minPeers
    && !(e?.tags || []).some((tag) => tag?.name === SIBLING_TAG)
    && !(e?.victim_asns || []).some((victim) =>
        isSameOrganization(names.get(Number(e.hijacker_asn)), names.get(Number(victim))));

// Notable hijacks, one per hijacker + prefix set (Radar files one row per
// observation, so one event often shows up more than once), the most-seen
// row kept, most-seen first. Exported for tests.
export const notableHijacks = (events, names = new Map()) => {
    const byKey = new Map();
    for (const row of (events || []).filter((e) => isNotableHijack(e, names))) {
        const key = `${row.hijacker_asn}|${[...(row.prefixes || [])].sort().join(',')}`;
        const kept = byKey.get(key);
        if (!kept || row.peer_ip_count > kept.peer_ip_count) byKey.set(key, row);
    }
    return [...byKey.values()].sort((a, b) => b.peer_ip_count - a.peer_ip_count);
};

// Prefix order: IPv4 before IPv6, then by network address and length;
// unparseable strings last, lexically.
const comparePrefixes = (a, b) => {
    const pa = parseCidr(a);
    const pb = parseCidr(b);
    if (pa && !pb) return -1;
    if (!pa && pb) return 1;
    if (!pa) return a < b ? -1 : a > b ? 1 : 0;
    if (pa.family !== pb.family) return pa.family - pb.family;
    if (pa.network !== pb.network) return pa.network < pb.network ? -1 : 1;
    return pa.prefix - pb.prefix;
};

// One hijack in the feed's shape: the victims are its subject; the announcing
// AS, the first prefixes in order, their total and the peers that saw it feed
// the frontend's description sentence. Ongoing while it has prefixes still
// announced and Radar has not marked it stale; it ends at the last message.
// Exported for tests.
export const normalizeHijack = (e, names = new Map()) => {
    const hijacker = Number(e.hijacker_asn);
    const ongoing = (e.on_going_count ?? 0) > 0 && !e.is_stale;
    const prefixes = [...new Set((e.prefixes || []).filter((p) => typeof p === 'string'))].sort(comparePrefixes);
    return {
        kind: 'hijack',
        id: `h-${e.id}`,
        startDate: parseRadarUtc(e.min_hijack_ts),
        endDate: ongoing ? null : parseRadarUtc(e.max_msg_ts || e.max_hijack_ts),
        locations: [...new Set((e.victim_countries || [])
            .filter((code) => /^[A-Za-z]{2}$/.test(code))
            .map((code) => code.toUpperCase()))],
        asns: [...new Set((e.victim_asns || []).map(Number))]
            .map((asn) => ({ asn, name: names.get(asn) ?? null })),
        origins: [],
        cause: null,
        level: null,
        description: null,
        scope: null,
        linkedUrl: null,
        hijacker: { asn: hijacker, name: names.get(hijacker) ?? null },
        prefixes: prefixes.slice(0, HIJACK_PREFIXES_SHOWN),
        prefixCount: prefixes.length,
        peers: e.peer_ip_count ?? 0,
    };
};

// A Radar hijack result → the notable few, normalized. Exported for tests.
export const normalizeHijacks = (result) => {
    const names = orgNames(result?.asn_info);
    return notableHijacks(result?.events, names)
        .map((e) => normalizeHijack(e, names))
        .filter((event) => event.startDate)
        .slice(0, HIJACK_LIMIT);
};

const hasContent = (event) => event.locations.length > 0 || event.asns.length > 0
    || event.origins.length > 0 || Boolean(event.description || event.scope || event.hijacker);

export const mergeEvents = (outages, anomalies, hijacks = []) => {
    const isDuplicate = (anomaly) => outages.some((outage) => {
        const sharesSubject = anomaly.locations.some((code) => outage.locations.includes(code))
            || anomaly.asns.some((a) => outage.asns.some((o) => o.asn === a.asn))
            || anomaly.origins.some((a) => outage.origins.some((o) => o.id === a.id));
        if (!sharesSubject) return false;
        return Math.abs(Date.parse(anomaly.startDate) - Date.parse(outage.startDate)) <= DEDUPE_WINDOW_MS;
    });
    // Two-level order, consumed by the frontend as-is: ongoing events first
    // (endDate null), ended ones after, newest-first inside each group. The
    // cap then favors ongoing events by construction.
    return [...outages, ...anomalies.filter((anomaly) => !isDuplicate(anomaly)), ...hijacks]
        .filter(hasContent)
        .sort((a, b) => {
            const aOngoing = a.endDate === null;
            const bOngoing = b.endDate === null;
            if (aOngoing !== bOngoing) return aOngoing ? -1 : 1;
            return Date.parse(b.startDate) - Date.parse(a.startDate);
        })
        .slice(0, MAX_EVENTS);
};

// The three Radar sources, each fetched and normalized on its own. Cold
// Radar queries take 7–21 s, so each call is allowed 30 s. A hijack page cut
// short may miss the most-seen rows: its events are kept but marked partial.
const OUTAGE_FETCH_TIMEOUT_MS = 30 * 1000;
const OUTAGE_SOURCES = {
    outages: async () => normalizeOutages((await fetchFromCloudflare(
        `/radar/annotations/outages?dateRange=${DATE_RANGE}&limit=50`,
        { timeoutMs: OUTAGE_FETCH_TIMEOUT_MS }))?.result?.annotations || []),
    anomalies: async () => normalizeAnomalies((await fetchFromCloudflare(
        `/radar/traffic_anomalies?dateRange=${DATE_RANGE}&limit=100`,
        { timeoutMs: OUTAGE_FETCH_TIMEOUT_MS }))?.result?.trafficAnomalies || []),
    hijacks: async () => {
        const json = await fetchFromCloudflare(`/radar/bgp/hijacks/events?dateRange=${DATE_RANGE}`
            + `&minConfidence=${HIJACK_THRESHOLDS.minConfidence}&per_page=${HIJACK_PAGE}`,
        { timeoutMs: OUTAGE_FETCH_TIMEOUT_MS });
        const events = normalizeHijacks(json?.result);
        const truncated = (json?.result_info?.total_count ?? 0) > (json?.result?.events?.length ?? 0);
        return truncated ? markPartial(events) : events;
    },
};

// In-memory outage feed. Each source keeps its last successful events; a
// refresh updates whichever sources answered and re-merges. Ready once any
// source has answered; partial (not edge-cached) while one never has, or
// while one's kept events are marked partial. All failing in one refresh
// throws and leaves the payload as it was. Refreshes are single-flight:
// callers during one share its promise. read() answers from memory,
// refreshing first when it is empty.
// `loadSource(name) → events[]` is injectable for tests. Exported for tests.
export const createOutageFeed = (loadSource = (name) => OUTAGE_SOURCES[name]()) => {
    const kept = { outages: null, anomalies: null, hijacks: null };
    let payload = null;
    let inFlight = null;

    const runRefresh = async () => {
        const names = Object.keys(kept);
        const settled = await Promise.allSettled(names.map((name) => loadSource(name)));
        const failed = [];
        settled.forEach((result, i) => {
            if (result.status === 'fulfilled') kept[names[i]] = result.value;
            else failed.push({ name: names[i], reason: result.reason });
        });
        if (failed.length === names.length) {
            throw failed[0].reason instanceof Error ? failed[0].reason : new Error('every Radar source failed');
        }
        for (const { name, reason } of failed) {
            logger.warn({ err: reason, source: name }, 'cf-radar: one outage source failed');
        }
        const body = { events: mergeEvents(kept.outages || [], kept.anomalies || [], kept.hijacks || []) };
        const complete = names.every((name) => kept[name] && isCompleteRadarAnswer(kept[name]));
        payload = complete ? body : markPartial(body);
        return payload;
    };

    const refresh = () => {
        inFlight ??= runRefresh().finally(() => { inFlight = null; });
        return inFlight;
    };

    return {
        refresh,
        read: async () => payload ?? refresh(),
        payload: () => payload,
        isReady: () => payload !== null,
    };
};

const outageFeed = createOutageFeed();
const OUTAGE_REFRESH_INTERVAL_MS = 30 * 60 * 1000;
let outagePollingStarted = false;

// Fill the feed now, then every 30 minutes. Idempotent; the timer is
// unref'd. A failed first fill is non-fatal — the next tick retries.
export const startOutagePolling = () => {
    if (outagePollingStarted) return;
    outagePollingStarted = true;
    outageFeed.refresh()
        .then(() => logger.info('📦 Outage feed primed'))
        .catch((error) => logger.warn({ err: error }, '⚠️  Outage feed initial refresh failed; will retry on schedule'));
    const tick = () => {
        withCronMonitor('cf-radar-outages-refresh', outageFeed.refresh, {
            schedule: { type: 'interval', value: OUTAGE_REFRESH_INTERVAL_MS / (60 * 1000), unit: 'minute' },
            checkinMargin: 5,
            maxRuntime: 5,
        }).catch((error) => {
            logger.error({ err: error }, 'cf-radar: outage feed refresh tick failed');
        });
    };
    setInterval(tick, OUTAGE_REFRESH_INTERVAL_MS).unref?.();
    logger.info(`🗓️  Outage feed auto refresh every ${OUTAGE_REFRESH_INTERVAL_MS / 60000} minutes`);
};

// -- view registry ----------------------------------------------------------

// guards: run by the dispatcher before fetch — each 400s invalid input and
//         normalizes params in place, so cache keys stay canonical.
// ttl:    edge-cache seconds, read by the /api/cfradar route middleware.
// fetch:  async (req.query) => payload; throws on upstream failure.
export const RADAR_VIEWS = {
    // The ASN data family (this, bgp-prefixes, /api/asn-profile) shares one
    // week of edge cache: the profile doesn't chase day-level precision.
    'asn': {
        guards: [requireValidASN()],
        ttl: 7 * 24 * 60 * 60,
        fetch: fetchAsnProfile,
    },
    'country-traffic': {
        guards: [requireValidCountry()],
        ttl: 30 * 24 * 60 * 60,
        fetch: fetchCountryTraffic,
    },
    // Origin is normally a memory read, so a short TTL costs nothing and
    // keeps the feed close to the poll.
    'outages': {
        guards: [],
        ttl: 15 * 60,
        fetch: outageFeed.read,
    },
    'bgp-prefixes': {
        guards: [requireValidASN()],
        ttl: 7 * 24 * 60 * 60,
        fetch: fetchBgpPrefixes,
    },
};
