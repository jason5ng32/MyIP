// Local ASPA lookup: the RPKI records in which an AS lists the networks it
// authorises as its upstream providers. server/datasets/datasets.js fetches
// Radar's full snapshot in one request and stores it distilled
// (buildAspaIndex below).
//
// Index file (JSON):
//   { v: 1, date, aspas: { <customer asn>: [provider asns, ascending] } }
// AS0 is dropped: a record listing only AS0 declares no providers → [].
//
// Source: https://developers.cloudflare.com/api/resources/radar/subresources/bgp/subresources/rpki/subresources/aspa/

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import logger from '../logger.js';
import { hasRadarApiKey } from '../cf-radar.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ASPA_DB_DIR = path.join(__dirname, '../../common/aspa-db');
export const ASPA_FILE = 'aspa.json';
export const ASPA_INDEX_VERSION = 1;

/**
 * Radar's snapshot payload → index object (shape in the header). Several
 * records of one customer merge. Throws on a payload of another shape.
 */
export const buildAspaIndex = (payload) => {
    const objects = payload?.result?.aspaObjects;
    if (!Array.isArray(objects)) throw new Error('malformed ASPA snapshot');
    const byCustomer = new Map();
    for (const { customerAsn, providers } of objects) {
        if (!Number.isInteger(customerAsn) || customerAsn <= 0 || !Array.isArray(providers)) {
            throw new Error('malformed ASPA record');
        }
        const known = byCustomer.get(customerAsn) || new Set();
        for (const asn of providers) if (asn !== 0) known.add(asn);
        byCustomer.set(customerAsn, known);
    }
    return {
        v: ASPA_INDEX_VERSION,
        date: payload.result.meta?.dataTime ?? null,
        aspas: Object.fromEntries([...byCustomer].map(([asn, providers]) => [asn, [...providers].sort((a, b) => a - b)])),
    };
};

/** Index file → Map<customer asn, provider asns>. Throws on a malformed or wrong-version file. */
export const readAspaIndex = (filePath) => {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (parsed?.v !== ASPA_INDEX_VERSION || !parsed.aspas) {
        throw new Error(`unsupported ASPA index (v=${parsed?.v})`);
    }
    return new Map(Object.entries(parsed.aspas).map(([asn, providers]) => [Number(asn), providers]));
};

let aspas = null;

const loadDatabase = () => {
    const filePath = path.join(ASPA_DB_DIR, ASPA_FILE);
    if (!fs.existsSync(filePath)) {
        // Info, not warn: deployments without a Cloudflare key never fetch one.
        logger.info({ dir: ASPA_DB_DIR }, '⚠️  ASPA index not present; upstreams come from CAIDA alone');
        aspas = null;
        return;
    }
    const start = Date.now();
    try {
        aspas = readAspaIndex(filePath);
        logger.info(`📦 ASPA index loaded — ${aspas.size} networks in ${Date.now() - start}ms`);
    } catch (error) {
        logger.warn({ err: error, path: filePath }, '⚠️  Failed to parse ASPA index');
    }
};

loadDatabase();

/** Reload the index after the dataset updater publishes a fresh one. */
export const reloadAspaDatabase = (reason = 'reload') => {
    logger.info(`🔄 Reloading ASPA index (${reason})`);
    loadDatabase();
};

/** Whether an index is loaded (false until the updater has built one). */
export const isAspaLoaded = () => aspas !== null;

/** Boot readiness probe: loaded, or never downloaded here (no Cloudflare key). */
export const isAspaReady = ({ configured = hasRadarApiKey, loaded = isAspaLoaded } = {}) => !configured() || loaded();

/**
 * The upstream providers `asn` declares: ASNs, [] when it declares having
 * none, null when it published no record, undefined when no index is loaded.
 */
export const declaredProvidersOf = (asn) => (aspas ? aspas.get(Number(asn)) ?? null : undefined);
