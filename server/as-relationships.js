// AS relationships as the ASN pages read them: CAIDA's snapshot, refined by
// the upstreams an AS declares itself (ASPA). The /api/asn-connectivity
// graph and the neighbour counts both take a node's upstreams from
// upstreamsOf, so the ASN Profile lists never disagree with the graph.
//
// CAIDA tends to misinfer non-Tier-1 "providers" of an AS adjacent to the
// Tier 1 clique past either bar below; such a provider is dropped unless the
// AS declares it. Nothing is reclassified: a dropped provider is simply not
// counted.

import { providersOf, peersOf, customersOf, customerCountOf, isTier1 } from './datasets/as-rel-db.js';
import { declaredProvidersOf } from './datasets/aspa-db.js';

// Peering-only bar: the hypergiant signature is clique peering (Google 12,
// Cloudflare 7). Combined bar: multihomed hosters with a real non-T1
// upstream sit at ≤6 Tier-1 adjacencies.
export const TIER1_PEERING_TRUSTED = 5;
export const TIER1_ADJACENCY_TRUSTED = 8;

// Default adjacency API; tests inject a fixture instead, where
// `declaredProvidersOf` is optional (absent = no ASPA data).
export const asRelApi = { providersOf, peersOf, customersOf, isTier1, customerCountOf, declaredProvidersOf };

const unique = (list) => [...new Set(list)];

// Whether CAIDA's non-Tier-1 providers of `asn` count as noise.
export const distrustsNonTier1Providers = (asn, rel = asRelApi) => {
    const tier1Providers = rel.providersOf(asn).filter((p) => rel.isTier1(p));
    const tier1Peers = rel.peersOf(asn).filter((p) => rel.isTier1(p));
    return tier1Peers.length >= TIER1_PEERING_TRUSTED
        || tier1Providers.length + tier1Peers.length >= TIER1_ADJACENCY_TRUSTED;
};

/**
 * Upstreams of `asn`: CAIDA's providers, minus the distrusted ones it
 * doesn't declare. With no CAIDA provider at all, a non-Tier-1 AS gets the
 * ones it declares.
 */
export const upstreamsOf = (asn, rel = asRelApi) => {
    const observed = unique(rel.providersOf(asn));
    const declared = rel.declaredProvidersOf?.(asn) || [];
    if (observed.length === 0) return rel.isTier1(asn) ? [] : [...declared];
    if (!distrustsNonTier1Providers(asn, rel)) return observed;
    return observed.filter((p) => rel.isTier1(p) || declared.includes(p));
};

// Upstreams, peers and customers of `origin` (ASN arrays). A pair listed as
// both transit and peering counts as transit only.
export const countedRelationships = (origin, rel = asRelApi) => {
    const providers = upstreamsOf(origin, rel);
    const customers = unique(rel.customersOf(origin));
    const transit = new Set([...rel.providersOf(origin), ...providers, ...customers]);
    const peers = unique(rel.peersOf(origin)).filter((asn) => !transit.has(asn));
    return { providers, peers, customers };
};
