// Turns what is typed into the Whois tool — a domain, a hostname or a URL —
// into the domain a registry holds a record for.

import { getDomain } from 'tldts-icann';
import { isValidDomain } from '../ip/valid-ip.js';

// `www.bbc.co.uk` → `bbc.co.uk`, `www.example.com` → `example.com`. The ICANN
// half of the Public Suffix List says where registrations start; a suffix
// entered on its own (`co.uk`) has a record too and passes through as is.
// Returns false when the input holds no domain.
export const parseWhoisDomain = (input) => {
    const address = /^https?:\/\//.test(input) ? input : `http://${input}`;
    try {
        const { hostname } = new URL(address);
        const domain = getDomain(hostname) ?? hostname;
        return isValidDomain(domain) ? domain : false;
    } catch {
        return false;
    }
};
