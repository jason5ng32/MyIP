// Composition behind /api/asn-profile: every data source of the ASN Profile
// page fetched in parallel, each under its own deadline, answered as one
// object. A source that fails or runs out of time is just absent (null) with
// its status set; the response is still whole. Pure apart from the injected
// loaders, so tests need no network.
//
// Response shape (one key per section, plus `status` and `incomplete`):
//   { asn, status: { radar, prefixes, connectivity, whois, rank, reputation, peeringdb },
//     incomplete: [section, …],
//     radar, prefixes, connectivity, whois, rank, reputation, peeringdb }
// status values: 'ok' (data present) · 'empty' (source answered, nothing
// for this AS) · 'error' (failed / timed out, no data) · 'disabled' (not
// configured on this deployment). Section data is non-null only for 'ok'.
//
// `incomplete` lists 'ok' sections whose source answered only in part (some
// of its upstream calls failed — today Radar's segments): the data is still
// shown, but the answer gets only the short degraded TTL (isCompleteProfile,
// backend-server.js). A loader signals it by resolving
// { status: 'ok', data, incomplete: true }.

import logger from './logger.js';
import { RADAR_TIMEOUT_MS } from './cf-radar.js';

export const SECTIONS = ['radar', 'prefixes', 'connectivity', 'whois', 'rank', 'reputation', 'peeringdb'];

// Upstream timeouts api/asn-profile.js hands to the sources that take one.
export const SOURCE_TIMEOUTS = { autnum: 5000, rank: 4000, reputation: 4000 };

const UPSTREAM_DEFAULT_MS = 8000; // fetchUpstream's default

// Worst-case time (ms) each source's own upstream timeouts allow, so a
// source that degrades internally still answers before its deadline:
//   radar        parallel Radar segment calls at the Radar timeout
//   prefixes     one Radar pfx2as call (Radar timeout) + local MaxMind
//   whois        IANA bootstrap (default, cached 24 h), then RDAP autnum
//   connectivity local CAIDA + ASPA, RIPEstat name fallback (3 s, in parallel)
//   rank / reputation  ASRank GraphQL / IPCheck.ing API
//   peeringdb    local index, no I/O
export const INNER_TIMEOUTS = {
    radar: RADAR_TIMEOUT_MS,
    prefixes: RADAR_TIMEOUT_MS,
    whois: UPSTREAM_DEFAULT_MS + SOURCE_TIMEOUTS.autnum,
    connectivity: 3000,
    rank: SOURCE_TIMEOUTS.rank,
    reputation: SOURCE_TIMEOUTS.reputation,
    peeringdb: 0,
};

// Per-section budget (ms): each sits above its source's worst case
// (INNER_TIMEOUTS), so the whole answer is bounded by the largest.
export const DEADLINES = {
    radar: 14000,
    prefixes: 14000,
    connectivity: 5000,
    whois: 14000,
    rank: 5000,
    reputation: 5000,
    peeringdb: 1000,
};

// Reject with a code 'deadline' error when `promise` outlives `ms`. The
// underlying work keeps running; its late result is ignored.
export const withDeadline = (promise, ms) => {
    let timer;
    const deadline = new Promise((_, reject) => {
        timer = setTimeout(() => {
            reject(Object.assign(new Error(`deadline of ${ms} ms exceeded`), { code: 'deadline' }));
        }, ms);
    });
    return Promise.race([promise, deadline]).finally(() => clearTimeout(timer));
};

const result = (status, data = null) => ({ status, data: status === 'ok' ? data : null });

// A field worth showing in the Radar ASN summary: any name, or a figure that
// isn't zero ('0', '0.00%', 0 — what Radar's routing stats give an AS it
// doesn't know).
export const hasMeaningfulField = (body) => Object.values(body || {}).some((value) => {
    if (typeof value === 'number') return Number.isFinite(value) && value !== 0;
    if (typeof value !== 'string' || !value.trim()) return false;
    const digits = value.replace(/[^\d.]/g, '');
    return !digits || parseFloat(digits) !== 0;
});

// -- per-section classification of a source's answer ------------------------

// `answer` is loadAsnSummary's (server/cf-radar.js). With failed segments,
// data is ok but incomplete; no data is an error, as the missing segments
// may have held it.
export const classifyRadar = ({ summary, failedSegments = [] } = {}) => {
    if (hasMeaningfulField(summary)) {
        return failedSegments.length > 0 ? { ...result('ok', summary), incomplete: true } : result('ok', summary);
    }
    if (failedSegments.length > 0) throw new Error(`Radar segments failed: ${failedSegments.join(', ')}`);
    return result('empty');
};

export const classifyPrefixes = (body) => {
    if (!Array.isArray(body?.prefixes)) throw new Error('malformed bgp-prefixes payload');
    return result(body.prefixes.length ? 'ok' : 'empty', body);
};

export const classifyConnectivity = (body) => {
    const counts = body?.neighbours?.counts || {};
    const neighbours = (counts.providers || 0) + (counts.peers || 0) + (counts.customers || 0);
    const edges = Array.isArray(body?.edges) ? body.edges.length : 0;
    // An ASPA record is an answer on its own (it may declare no upstreams).
    return result(edges || neighbours || body?.neighbours?.aspa ? 'ok' : 'empty', body);
};

export const classifyRank = (record) => result(record?.rank != null ? 'ok' : 'empty', record);

// `answer` is requestAsnReputation's: null = not configured. Only a 200
// with a boolean `found` is an answer; any other status or shape throws.
export const classifyReputation = (answer) => {
    if (!answer) return result('disabled');
    if (answer.status !== 200) throw new Error(`reputation upstream responded ${answer.status}`);
    if (typeof answer.data?.found !== 'boolean') throw new Error('malformed reputation payload');
    return result(answer.data.found ? 'ok' : 'empty', answer.data);
};

// `loaded` false = no PeeringDB index on this deployment; `record` is
// lookupPeeringdb's (null when the AS has none).
export const classifyPeeringdb = (loaded, record) => {
    if (!loaded) return result('disabled');
    return result(record ? 'ok' : 'empty', record);
};

// -- loaders ------------------------------------------------------------------

// Section loaders over the real data functions (injected — see
// api/asn-profile.js). Each resolves { status, data, incomplete? } or throws.
//   deps: { hasRadarKey(), fetchRadarAsn(asn) (loadAsnSummary's shape),
//           fetchRadarPrefixes(asn), getConnectivity(asn), rdapAutnum(asn),
//           isAutnumMissing(err), queryAsRank(asn), requestReputation(asn),
//           isPeeringdbLoaded(), lookupPeeringdb(asn),
//           isPartialPrefixes(body)? — true marks an 'ok' prefixes section incomplete }
export const buildSectionLoaders = (deps) => ({
    radar: async (asn) => (deps.hasRadarKey() ? classifyRadar(await deps.fetchRadarAsn(asn)) : result('disabled')),
    prefixes: async (asn) => {
        if (!deps.hasRadarKey()) return result('disabled');
        const body = await deps.fetchRadarPrefixes(asn);
        const section = classifyPrefixes(body);
        // e.g. countries missing for want of MaxMind: shown, not cached for a week.
        return section.status === 'ok' && deps.isPartialPrefixes?.(body) ? { ...section, incomplete: true } : section;
    },
    connectivity: async (asn) => classifyConnectivity(await deps.getConnectivity(asn)),
    whois: async (asn) => {
        try {
            return result('ok', await deps.rdapAutnum(asn));
        } catch (error) {
            if (deps.isAutnumMissing(error)) return result('empty');
            throw error;
        }
    },
    rank: async (asn) => classifyRank(await deps.queryAsRank(asn)),
    reputation: async (asn) => classifyReputation(await deps.requestReputation(asn)),
    peeringdb: async (asn) => classifyPeeringdb(deps.isPeeringdbLoaded(), deps.lookupPeeringdb(asn)),
});

// Run every loader under its deadline and assemble the response body.
export const composeAsnProfile = async (asn, loaders, { deadlines = DEADLINES } = {}) => {
    const settled = await Promise.allSettled(
        SECTIONS.map((section) => withDeadline(Promise.resolve().then(() => loaders[section](asn)), deadlines[section])),
    );
    const body = { asn, status: {}, incomplete: [] };
    settled.forEach((outcome, i) => {
        const section = SECTIONS[i];
        if (outcome.status === 'fulfilled') {
            body.status[section] = outcome.value.status;
            body[section] = outcome.value.data;
            if (outcome.value.incomplete && outcome.value.status === 'ok') body.incomplete.push(section);
        } else {
            logger.warn({ err: outcome.reason, asn, section }, 'asn-profile: section failed');
            body.status[section] = 'error';
            body[section] = null;
        }
    });
    return body;
};

// Every configured source failed — the only case answered as an error.
export const allSourcesFailed = (body) => {
    const live = Object.values(body?.status || {}).filter((status) => status !== 'disabled');
    return live.length > 0 && live.every((status) => status === 'error');
};

// Whether an answer earns the full edge-cache TTL: no section in error or
// incomplete. A degraded one gets a day (backend-server.js), so a failure is
// never pinned for a week.
export const isCompleteProfile = (body) => Boolean(body?.status)
    && !Object.values(body.status).includes('error')
    && !(body.incomplete?.length > 0);
