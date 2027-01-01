// /api/whois — registry record for an IP, a domain or an ASN. IPs and ASNs
// go to RIR RDAP, domains (by their registered name) to port-43 WHOIS with an
// RDAP fallback; every path answers with a WHOIS-like `__raw` text block for
// the Whois tool.

import whoiser from 'whoiser';
import { getDomain } from 'tldts-icann';
import { isValidIP, isUsablePublicIP } from '../common/valid-ip.js';
import { rdapDomain, rdapIp, rdapAutnum, isAutnumMissing, isDomainMissing } from '../server/rdap.js';
import logger from '../server/logger.js';

// Labels neither open nor close on a hyphen, but may hold a run of them:
// internationalized names arrive in punycode (`xn--bcher-kva.de`), TLD included.
const isValidDomain = (domain) => {
    const domainPattern = /^([a-z0-9]+(-+[a-z0-9]+)*\.)+([a-z]{2,}|xn--[a-z0-9-]*[a-z0-9])$/i;
    return domainPattern.test(domain);
};

// A whoiser.domain() response is considered usable if at least one of
// its WHOIS-server keys carries a non-empty `__raw` text block. An
// empty object, or one with only metadata but no raw text, means the
// TLD doesn't have a reachable port-43 server (common for newer gTLDs
// like .ing / .app) — that's when we fall back to RDAP.
function domainHasWhoisText(result) {
    if (!result || typeof result !== 'object') return false;
    return Object.values(result).some(
        (v) => v && typeof v === 'object' && typeof v.__raw === 'string' && v.__raw.length > 0,
    );
}

export default async (req, res) => {
    const query = req.query.q;
    // typeof check also rejects the array form (?q=a&q=b) express produces.
    if (!query || typeof query !== 'string') {
        return res.status(400).json({ error: 'No address provided' });
    }

    // ASN path: RDAP autnum only — no port-43 fallback. The route's
    // normalizeAsnQuery guard has already canonicalized the query to AS<n>.
    const asnMatch = /^AS(\d+)$/.exec(query);
    if (asnMatch) {
        try {
            return res.json(await rdapAutnum(Number(asnMatch[1])));
        } catch (e) {
            if (isAutnumMissing(e)) {
                return res.status(404).json({ error: e.message });
            }
            logger.error({ err: e, query }, 'Failed to get RDAP autnum info');
            return res.status(500).json({ error: e.message });
        }
    }
    // Registries know the registered domain, not the hostnames under it:
    // `www.bbc.co.uk` → `bbc.co.uk` by the ICANN public suffixes. A suffix on
    // its own (`co.uk`) has a record too and passes through as is.
    const domain = isValidIP(query) ? null : (getDomain(query) ?? query);
    if (domain !== null && !isValidDomain(domain)) {
        return res.status(400).json({ error: 'Invalid IP or address' });
    }
    // Only publicly routable addresses have a registry record — asking RDAP
    // or WHOIS about anything else burns an upstream call to earn a
    // guaranteed failure. Visitors paste their LAN address routinely.
    if (isValidIP(query) && !isUsablePublicIP(query)) {
        return res.status(400).json({ error: 'Not a public IP address' });
    }

    // IP path: RDAP first — authoritative-RIR HTTPS + JSON, immune to the
    // port-43 referral mess (rwhois://host:port referrals point at a
    // protocol WHOIS clients can't speak). whoiser stays as fallback,
    // pinned to one hop (`follow: 1`) so it never chases a referral.
    if (isValidIP(query)) {
        try {
            return res.json(await rdapIp(query));
        } catch (e) {
            logger.warn({ err: e, query }, 'whois: RDAP IP lookup failed, trying WHOIS');
        }
        try {
            const ipinfo = await whoiser.ip(query, { timeout: 5000, follow: 1, raw: true });
            return res.json(ipinfo);
        } catch (e) {
            logger.error({ err: e, query }, 'Failed to get IP info');
            return res.status(500).json({ error: e.message });
        }
    }

    // Domain path: whoiser first (rich port-43 data for legacy gTLDs),
    // fall back to RDAP only when whoiser returned nothing useful.
    let domaininfo = null;
    try {
        domaininfo = await whoiser.domain(domain, {
            ignorePrivacy: false,
            timeout: 5000,
            follow: 2,
            raw: true,
        });
    } catch {
        // Swallow — we'll attempt RDAP next; only bubble up if that
        // fails too.
    }

    if (domainHasWhoisText(domaininfo)) {
        return res.json(domaininfo);
    }

    try {
        const rdap = await rdapDomain(domain);
        return res.json(rdap);
    } catch (e) {
        if (isDomainMissing(e)) {
            if (e.message.startsWith('No RDAP endpoint for ')) {
                logger.warn({ query: domain }, 'whois: TLD has no RDAP endpoint');
            }
            return res.status(404).json({ error: e.message });
        }
        logger.error({ err: e, query: domain }, 'Failed to get RDAP info');
        return res.status(500).json({ error: e.message });
    }
};
