// A route hijack row of the Pulse outage list: the AS labels and the facts
// behind its description sentence, read from one /api/cfradar?view=outages
// hijack event.

// "AS64501: Example Transit", or "AS64501" without a name.
export const asLabel = ({ asn, name } = {}) => (name ? `AS${asn}: ${name}` : `AS${asn}`);

// Hijack event → { victim, otherVictims, hijacker, prefixes, prefixCount,
// morePrefixes, peers }, or null when it lacks a victim AS, the announcing
// AS, a prefix or a peer count — the sentence is then left out.
export const describeHijack = (event) => {
    const victims = Array.isArray(event?.asns) ? event.asns.filter((a) => Number.isInteger(a?.asn)) : [];
    const prefixes = Array.isArray(event?.prefixes)
        ? event.prefixes.filter((p) => typeof p === 'string' && p !== '')
        : [];
    const peers = Number.isInteger(event?.peers) ? event.peers : 0;
    if (!Number.isInteger(event?.hijacker?.asn) || victims.length === 0 || prefixes.length === 0 || peers < 1) {
        return null;
    }
    const prefixCount = Math.max(Number.isInteger(event.prefixCount) ? event.prefixCount : 0, prefixes.length);
    return {
        victim: asLabel(victims[0]),
        otherVictims: victims.length - 1,
        hijacker: asLabel(event.hijacker),
        prefixes,
        prefixCount,
        morePrefixes: prefixCount > prefixes.length,
        peers,
    };
};
