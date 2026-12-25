// Tests for server/as-relationships.js — the upstream rule the
// /api/asn-connectivity graph and the relationship counts share: a distrusted
// non-Tier-1 provider is dropped (not reclassified) unless the AS declares it
// in ASPA, and declared providers stand in where CAIDA has none. The walk
// itself is covered in asn-connectivity.test.js.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
    TIER1_PEERING_TRUSTED, TIER1_ADJACENCY_TRUSTED, distrustsNonTier1Providers,
    countedRelationships, upstreamsOf,
} from '../server/as-relationships.js';
import { buildTopology, buildNeighbours, fillNeighbourNames } from '../api/asn-connectivity.js';

// p2c and p2p edges → an adjacency API like server/datasets/as-rel-db.js.
const makeRel = ({ p2c = [], p2p = [], tier1s = [] }) => {
    const providers = new Map();
    const customers = new Map();
    const peers = new Map();
    const add = (map, k, v) => map.set(k, [...(map.get(k) || []), v]);
    for (const [provider, customer] of p2c) {
        add(providers, customer, provider);
        add(customers, provider, customer);
    }
    for (const [a, b] of p2p) {
        add(peers, a, b);
        add(peers, b, a);
    }
    const t1 = new Set(tier1s);
    return {
        providersOf: (asn) => providers.get(asn) || [],
        peersOf: (asn) => peers.get(asn) || [],
        customersOf: (asn) => customers.get(asn) || [],
        isTier1: (asn) => t1.has(asn),
        customerCountOf: (asn) => (customers.get(asn) || []).length,
    };
};

// 101–108 are the clique. HYPER peers with seven of them and is (wrongly)
// listed as a customer of REGIONAL, which itself buys from Tier 1 101.
const HYPER = 13335;
const REGIONAL = 500;
const CLIQUE = [101, 102, 103, 104, 105, 106, 107, 108];
const rel = makeRel({
    tier1s: CLIQUE,
    p2c: [[101, REGIONAL], [REGIONAL, HYPER], [REGIONAL, 800], [HYPER, 600], [REGIONAL, 900], [101, 900]],
    p2p: [...CLIQUE.slice(0, 7).map((t) => [HYPER, t]), [HYPER, 700]],
});

describe('distrustsNonTier1Providers', () => {
    it('applies the graph bars', () => {
        assert.equal(distrustsNonTier1Providers(HYPER, rel), true);
        assert.equal(distrustsNonTier1Providers(REGIONAL, rel), false);
        const peersOnly = makeRel({ tier1s: CLIQUE, p2p: CLIQUE.slice(0, TIER1_PEERING_TRUSTED - 1).map((t) => [1, t]) });
        assert.equal(distrustsNonTier1Providers(1, peersOnly), false);
        const mixed = makeRel({
            tier1s: CLIQUE,
            p2c: CLIQUE.slice(0, TIER1_ADJACENCY_TRUSTED - 4).map((t) => [t, 1]),
            p2p: CLIQUE.slice(4, 8).map((t) => [1, t]),
        });
        assert.equal(distrustsNonTier1Providers(1, mixed), true);
    });
});

describe('countedRelationships', () => {
    it('a hypergiant: the distrusted non-Tier-1 provider is not counted at all', () => {
        const { providers, peers, customers } = countedRelationships(HYPER, rel);
        assert.deepEqual(providers, []);
        assert.deepEqual(customers, [600]);
        assert.deepEqual(peers, [...CLIQUE.slice(0, 7), 700]);
        assert.equal(peers.includes(REGIONAL), false);
    });

    it('the other end is untouched: no customer-side inference', () => {
        const { providers, peers, customers } = countedRelationships(REGIONAL, rel);
        assert.deepEqual(providers, [101]);
        assert.deepEqual(customers, [HYPER, 800, 900]);
        assert.deepEqual(peers, []);
    });

    it('an ordinary AS keeps every provider; transit wins over peering', () => {
        const ordinary = makeRel({ p2c: [[20, 10], [21, 10], [10, 50]], p2p: [[10, 20], [10, 40]] });
        assert.deepEqual(countedRelationships(10, ordinary), { providers: [20, 21], peers: [40], customers: [50] });
    });
});

describe('upstreamsOf with ASPA declarations', () => {
    const declaring = (base, aspas) => ({ ...base, declaredProvidersOf: (asn) => aspas[asn] ?? null });

    it('keeps a distrusted provider the AS declares, and only that one', () => {
        const twoNoisy = makeRel({
            tier1s: CLIQUE,
            p2c: [[101, HYPER], [REGIONAL, HYPER], [501, HYPER]],
            p2p: CLIQUE.slice(1, 7).map((t) => [HYPER, t]),
        });
        assert.deepEqual(upstreamsOf(HYPER, declaring(twoNoisy, { [HYPER]: [REGIONAL, 999] })),
            [101, REGIONAL]);
        assert.deepEqual(upstreamsOf(HYPER, declaring(twoNoisy, {})), [101]);
    });

    it('a trusted AS keeps CAIDA\'s providers whatever it declares', () => {
        assert.deepEqual(upstreamsOf(REGIONAL, declaring(rel, { [REGIONAL]: [777] })), [101]);
        assert.deepEqual(upstreamsOf(REGIONAL, declaring(rel, { [REGIONAL]: [] })), [101]);
    });

    it('declared providers stand in only where CAIDA has none', () => {
        const unseen = declaring(rel, { 64500: [REGIONAL, 101], 64501: [] });
        assert.deepEqual(upstreamsOf(64500, unseen), [REGIONAL, 101]);
        assert.deepEqual(upstreamsOf(64501, unseen), []);
        assert.deepEqual(upstreamsOf(64502, unseen), []);
    });

    it('a Tier 1 never gets upstreams from its declaration', () => {
        assert.deepEqual(upstreamsOf(102, declaring(rel, { 102: [REGIONAL] })), []);
    });

    it('a stand-in upstream that CAIDA has as a peer counts as transit only', () => {
        const peered = declaring(makeRel({ p2p: [[64500, 20], [64500, 40]] }), { 64500: [20] });
        assert.deepEqual(countedRelationships(64500, peered), { providers: [20], peers: [40], customers: [] });
    });
});

describe('lists and graph agree', () => {
    it('a declared provider is both counted and drawn', () => {
        const declared = { ...rel, declaredProvidersOf: (asn) => (asn === HYPER ? [REGIONAL] : null) };
        assert.equal(buildNeighbours(HYPER, declared, () => null).counts.providers, 1);
        assert.ok(buildTopology(HYPER, declared).edges.some((e) => e.from === HYPER && e.to === REGIONAL && e.kind === 'transit'));
    });

    it('hypergiant: no upstream in the counts, none drawn', () => {
        const neighbours = buildNeighbours(HYPER, rel, () => null);
        assert.deepEqual(neighbours.counts, { providers: 0, peers: 8, customers: 1 });
        const graph = buildTopology(HYPER, rel);
        assert.equal(graph.nodes.some((n) => n.asn === REGIONAL), false);
        assert.ok(graph.edges.every((e) => e.kind === 'peering'));
    });

    it('regional: counts match the lists', () => {
        assert.deepEqual(buildNeighbours(REGIONAL, rel, () => null).counts, { providers: 1, peers: 0, customers: 3 });
    });
});

describe('fillNeighbourNames', () => {
    it('fills names as2org lacks from the graph nodes', () => {
        const neighbours = { providers: [{ asn: 1, name: null }], peers: [{ asn: 2, name: 'Kept' }], customers: [{ asn: 3, name: null }] };
        fillNeighbourNames(neighbours, [{ asn: 1, name: 'From graph' }, { asn: 2, name: 'Other' }]);
        assert.equal(neighbours.providers[0].name, 'From graph');
        assert.equal(neighbours.peers[0].name, 'Kept');
        assert.equal(neighbours.customers[0].name, null);
    });

    it('fills the declared-only list too', () => {
        const neighbours = { providers: [], peers: [], customers: [], aspa: { only: [{ asn: 1, name: null }] } };
        fillNeighbourNames(neighbours, [{ asn: 1, name: 'From graph' }]);
        assert.equal(neighbours.aspa.only[0].name, 'From graph');
    });
});
