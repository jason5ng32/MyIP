// Unit tests for groupProviders / normalizeIndicator — the Service Status
// page's split into the issues and operational card groups.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { groupProviders, normalizeIndicator } from '../frontend/utils/features/service-status-groups.js';

// Listed out of name order, so a test that passes on list order fails.
const PROVIDERS = [
    { id: 'h', name: 'Hotel' },
    { id: 'c', name: 'charlie' },
    { id: 'f', name: 'Foxtrot' },
    { id: 'a', name: 'Alpha' },
    { id: 'g', name: 'Golf' },
    { id: 'd', name: 'Delta' },
    { id: 'b', name: 'Bravo' },
    { id: 'e', name: 'echo' },
];
const ids = (list) => list.map((p) => p.id);
const ALPHABETICAL = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

// id → indicator (or [indicator, latestIssueAt]) → the overview's statusById.
const status = (map) => Object.fromEntries(Object.entries(map).map(([id, v]) => {
    const [indicator, latestIssueAt = null] = Array.isArray(v) ? v : [v];
    return [id, { indicator, latestIssueAt, page: '' }];
}));

describe('normalizeIndicator', () => {
    it('keeps the Statuspage indicators', () => {
        for (const v of ['none', 'minor', 'major', 'critical', 'maintenance']) {
            assert.equal(normalizeIndicator(v), v);
        }
    });

    it('reads anything else as unknown', () => {
        for (const v of [undefined, null, '', 'unknown', 'degraded', 'toString']) {
            assert.equal(normalizeIndicator(v), 'unknown');
        }
    });
});

describe('groupProviders', () => {
    it('puts critical / major / minor / maintenance in issues', () => {
        const out = groupProviders(PROVIDERS, status({
            a: 'maintenance', b: 'none', c: 'minor', d: 'critical', e: 'major', f: 'none', g: 'none', h: 'none',
        }));
        assert.deepEqual(ids(out.issues).sort(), ['a', 'c', 'd', 'e']);
        assert.deepEqual(ids(out.operational), ['b', 'f', 'g', 'h']);
    });

    it('orders issues by their latest open incident, newest first, whatever the severity', () => {
        const out = groupProviders(PROVIDERS, status({
            a: ['critical', '2026-11-27T08:00:00Z'],
            b: ['minor', '2026-11-28T09:00:00Z'],
            c: ['major', '2026-11-28T07:30:00.000Z'],
        }));
        assert.deepEqual(ids(out.issues), ['b', 'c', 'a']);
    });

    it('puts issues without an open incident after the dated ones, by severity, then name', () => {
        const out = groupProviders(PROVIDERS, status({
            h: ['maintenance'],
            g: ['minor', '2026-11-20T00:00:00Z'],
            f: ['major'],
            e: ['minor', 'junk'],
            d: ['minor'],
            b: ['major'],
            a: ['major', '2026-11-28T00:00:00Z'],
        }));
        assert.deepEqual(ids(out.issues), ['a', 'g', 'b', 'f', 'd', 'e', 'h']);
    });

    it('breaks a timestamp tie by severity, then name', () => {
        const at = '2026-11-28T00:00:00Z';
        const out = groupProviders(PROVIDERS, status({ h: ['minor', at], d: ['major', at], b: ['minor', at] }));
        assert.deepEqual(ids(out.issues), ['d', 'b', 'h']);
    });

    it('lists operational providers by name, case-insensitively, unknown ones last and by name', () => {
        const out = groupProviders(PROVIDERS, status({
            a: 'unknown', b: 'none', c: 'bogus', d: 'none', f: 'none', g: 'major', h: 'none', e: 'none',
        }));
        assert.deepEqual(ids(out.operational), ['b', 'd', 'e', 'f', 'h', 'a', 'c']);
        assert.deepEqual(ids(out.issues), ['g']);
    });

    it('reads a provider the overview left out as unknown', () => {
        const out = groupProviders(PROVIDERS, status({ a: 'none', b: 'none' }));
        assert.deepEqual(ids(out.operational), ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
    });

    it('leaves issues empty when everything is operational', () => {
        const all = status(Object.fromEntries(PROVIDERS.map((p) => [p.id, 'none'])));
        const out = groupProviders(PROVIDERS, all);
        assert.deepEqual(out.issues, []);
        assert.deepEqual(ids(out.operational), ALPHABETICAL);
    });

    it('puts every provider in the operational group by name while loading', () => {
        const out = groupProviders(PROVIDERS, status({ a: ['major', '2026-11-28T00:00:00Z'] }), { loading: true });
        assert.deepEqual(out.issues, []);
        assert.deepEqual(ids(out.operational), ALPHABETICAL);
    });

    it('puts every provider in the operational group by name after a failed fetch', () => {
        const out = groupProviders(PROVIDERS, status({ a: 'major' }), { failed: true });
        assert.deepEqual(out.issues, []);
        assert.deepEqual(ids(out.operational), ALPHABETICAL);
    });

    it('returns the same provider objects and leaves the input untouched', () => {
        const list = [...PROVIDERS];
        const out = groupProviders(list, status({ a: 'none', b: 'major' }));
        assert.equal(out.issues[0], PROVIDERS[6]);
        assert.deepEqual(ids(list), ids(PROVIDERS));
    });
});
