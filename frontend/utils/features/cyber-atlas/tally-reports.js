// Per-browser dedupe of Cyber Atlas tally reports: localStorage keeps
// `{ code: lastReportedEpochMs }`, so a browser reports each archetype at most
// once per TALLY_REPORT_TTL_MS; a report that fails gives its claim back.
// Unusable storage means no report.

import { CYBER_ARCHETYPES } from '../../../data/cyber-atlas.js';

export const TALLY_STORAGE_KEY = 'cyberAtlasTally';
export const TALLY_REPORT_TTL_MS = 24 * 60 * 60 * 1000;

const KNOWN_CODES = new Set(CYBER_ARCHETYPES.map((item) => item.code));

const isPlainObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);

// The stored entries still in their window; expired, future-dated, unknown or malformed ones are dropped.
export const liveTallyReports = (raw, now) => {
    if (!isPlainObject(raw)) return {};
    return Object.fromEntries(Object.entries(raw).filter(([code, at]) => (
        KNOWN_CODES.has(code) && Number.isFinite(at) && at <= now && now - at < TALLY_REPORT_TTL_MS
    )));
};

// A corrupt value starts over rather than blocking every later report.
const parseStored = (text) => {
    try {
        return JSON.parse(text ?? 'null');
    } catch {
        return null;
    }
};

// True when this browser may report `code` now. The report is recorded (and
// the store pruned) before it is sent, so a storage failure never sends.
export const claimTallyReport = (storage, code, now = Date.now()) => {
    if (!storage || !KNOWN_CODES.has(code)) return false;
    try {
        const live = liveTallyReports(parseStored(storage.getItem(TALLY_STORAGE_KEY)), now);
        const claimed = !(code in live);
        if (claimed) live[code] = now;
        storage.setItem(TALLY_STORAGE_KEY, JSON.stringify(live));
        return claimed;
    } catch {
        return false;
    }
};

// Gives `code`'s claim back after its report failed, so a later reveal may
// report it; unusable storage is left as it is.
export const releaseTallyReport = (storage, code) => {
    if (!storage) return;
    try {
        const stored = parseStored(storage.getItem(TALLY_STORAGE_KEY));
        if (!isPlainObject(stored) || !Object.hasOwn(stored, code)) return;
        delete stored[code];
        storage.setItem(TALLY_STORAGE_KEY, JSON.stringify(stored));
    } catch {
        // Nothing to give back.
    }
};
