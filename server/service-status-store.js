// In-memory poller + cache for the "Service Status" section.
//
// Rather than fetch upstream status pages on each visitor request, a single
// background timer refreshes all providers every REFRESH_INTERVAL and keeps
// the latest normalized snapshot in memory. Request handlers just read the
// snapshot — upstream load is constant (2 endpoints per provider / 5 min,
// +1 per incident.io page) no matter how much traffic the site gets.
//
// Mirrors the bootstrap-at-boot + start-scheduler shape of the MaxMind / CAIDA
// updaters, but kept deliberately lean: memory only, no files, no locks.

import { fetchUpstream } from '../common/fetch-with-timeout.js';
import logger from './logger.js';
import { withCronMonitor } from './sentry-cron.js';
import { STATUS_PROVIDERS } from './service-status-providers.js';
import { assembleProvider, overviewEntry } from './service-status-transform.js';

const REFRESH_INTERVAL_MS = 5 * 60 * 1000;
// Scheduled rounds start one provider per step, which keeps their DNS queries
// under the per-second limits some resolvers apply.
const PROVIDER_SPACING_MS = 500;

// Latest snapshot served to clients. `updatedAt` stays null until the first
// successful-or-degraded refresh lands.
let snapshot = { updatedAt: null, providers: [] };
let schedulerStarted = false;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Fetch + parse one JSON endpoint; throws on non-2xx so the caller can degrade.
async function fetchJson(url) {
    const res = await fetchUpstream(url);
    if (!res.ok) throw new Error(`upstream ${res.status}`);
    return res.json();
}

// Refresh a single provider. Never throws.
//
// `previous` is this provider's last published entry (if any). On a failed
// summary fetch we serve last-known-good rather than flipping a healthy
// provider to 'unknown' — upstream status pages have frequent transient
// blips (DNS hiccups, TLS resets) that shouldn't surface as "status
// unavailable". Only the genuinely-degraded case (no prior good data) is a
// warn; recoverable blips drop to debug to keep the prod log quiet.
async function refreshProvider(provider, previous) {
    const structureUrl = provider.platform === 'incident.io'
        ? `${provider.api}/proxy/${new URL(provider.api).host}`
        : null;
    const [summary, incidents, structure] = await Promise.allSettled([
        fetchJson(`${provider.api}/api/v2/summary.json`),
        fetchJson(`${provider.api}/api/v2/incidents.json`),
        structureUrl ? fetchJson(structureUrl) : null,
    ]);
    const summaryJson = summary.status === 'fulfilled' ? summary.value : null;
    const incidentsJson = incidents.status === 'fulfilled' ? incidents.value : null;
    const structureJson = structure.status === 'fulfilled' ? structure.value : null;

    if (!summaryJson) {
        const hadGood = previous && previous.indicator !== 'unknown';
        if (hadGood) {
            logger.debug({ provider: provider.id }, 'service-status refresh blip; serving last-known-good');
            return previous;
        }
        logger.warn({ err: summary.reason, provider: provider.id }, 'service-status summary fetch failed (no prior data)');
    }

    // A failed structure fetch falls back to the summary's own components.
    if (structureUrl && !structureJson && summaryJson) {
        logger.debug({ err: structure.reason, provider: provider.id }, 'service-status structure fetch failed; using summary components');
    }

    const entry = assembleProvider(provider, summaryJson, incidentsJson, structureJson);
    // Keep prior incidents if only the incidents endpoint blipped this tick.
    if (!incidentsJson && previous?.incidents?.length) {
        entry.incidents = previous.incidents;
        entry.latestIssueAt = previous.latestIssueAt ?? null;
    }
    return entry;
}

// Refresh every provider and publish a new snapshot once all have settled.
// `spacingMs` staggers the providers' starts; 0 starts them all at once.
export const refreshServiceStatus = async ({ spacingMs = 0 } = {}) => {
    const prevById = new Map(snapshot.providers.map((p) => [p.id, p]));
    const providers = await Promise.all(
        STATUS_PROVIDERS.map(async (p, index) => {
            if (spacingMs) await sleep(index * spacingMs);
            return refreshProvider(p, prevById.get(p.id));
        }),
    );
    snapshot = { updatedAt: new Date().toISOString(), providers };
    return snapshot;
};

// Lightweight overview: every provider's status light and latest open
// incident start, without the heavier components / incidents arrays. Served
// by /api/service-status so the initial page load stays small; detail is
// pulled per-provider on demand.
export function getServiceStatusOverview() {
    return {
        updatedAt: snapshot.updatedAt,
        providers: snapshot.providers.map(overviewEntry),
    };
}

// One provider's full cached entry (or null if not in the snapshot yet).
// Backs the components / incidents detail endpoints.
export function getProviderDetail(id) {
    return snapshot.providers.find((p) => p.id === id) || null;
}

// Whether a refresh has completed — false until the boot fill lands.
export const isServiceStatusPrimed = () => snapshot.updatedAt !== null;

// Populate the cache once at boot, starting every provider at once. Non-fatal:
// a failure leaves an empty snapshot that the next scheduled tick will fill.
export async function bootstrapServiceStatus() {
    try {
        await refreshServiceStatus();
        logger.info('📦 Service status cache primed');
    } catch (error) {
        logger.warn({ err: error }, '⚠️  Service status initial refresh failed; will retry on schedule');
    }
}

// Start the 5-minute refresh loop. Idempotent; timer is unref'd so it never
// keeps the process alive on its own.
export const startServiceStatusPolling = () => {
    if (schedulerStarted) return;
    schedulerStarted = true;
    // withCronMonitor reports ok/error check-ins to Sentry Crons (no-op
    // without a backend DSN) so a dead poller surfaces as a missed check-in.
    const tick = () => {
        const refresh = () => refreshServiceStatus({ spacingMs: PROVIDER_SPACING_MS });
        withCronMonitor('service-status-refresh', refresh, {
            schedule: { type: 'interval', value: REFRESH_INTERVAL_MS / (60 * 1000), unit: 'minute' },
            checkinMargin: 5,
            maxRuntime: 5,
        }).catch((error) => {
            logger.error({ err: error }, 'service-status refresh tick failed');
        });
    };
    setInterval(tick, REFRESH_INTERVAL_MS).unref?.();
    logger.info(`🗓️  Service status auto refresh every ${REFRESH_INTERVAL_MS / 60000} minutes (${STATUS_PROVIDERS.length} providers)`);
};
