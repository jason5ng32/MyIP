// Turns what is typed into the Whois tool — a domain, a hostname or a URL —
// into the hostname sent to `/api/whois`, which picks the registered domain.

import { isValidDomain } from '../ip/valid-ip.js';

// `https://www.bbc.co.uk/news` → `www.bbc.co.uk`: the hostname as typed, no
// labels cut. Returns false when the input holds no domain.
export const parseWhoisDomain = (input) => {
    const typed = input.trim();
    const address = /^https?:\/\//i.test(typed) ? typed : `http://${typed}`;
    try {
        const { hostname } = new URL(address);
        return isValidDomain(hostname) ? hostname : false;
    } catch {
        return false;
    }
};
