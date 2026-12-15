// Accept-Encoding negotiation for the static server's precompressed assets
// (server/precompressed-assets.js): which of the available content codings
// a request accepts, honouring q-values (RFC 9110 §12.5.3).

const QVALUE = /^(?:0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/;
const ALIASES = { 'x-gzip': 'gzip' };

// Header → Map of coding → q. An entry with a malformed q is dropped; the
// first entry for a coding wins.
export const parseAcceptEncoding = (header) => {
    const accepted = new Map();
    if (typeof header !== 'string') return accepted;
    for (const part of header.split(',')) {
        const [rawCoding, ...params] = part.split(';').map((piece) => piece.trim());
        const coding = ALIASES[rawCoding.toLowerCase()] ?? rawCoding.toLowerCase();
        if (!coding || accepted.has(coding)) continue;
        let q = 1;
        const qParam = params.find((param) => /^q\s*=/i.test(param));
        if (qParam) {
            const value = qParam.replace(/^q\s*=\s*/i, '');
            if (!QVALUE.test(value)) continue;
            q = Number(value);
        }
        accepted.set(coding, q);
    }
    return accepted;
};

// The accepted coding with the highest q among `available` (in the server's
// order of preference, which breaks ties); null for none, or when the header
// names `identity` with a higher q. `*` covers codings the header does not
// name; a missing header accepts none.
export const pickEncoding = (header, available) => {
    const accepted = parseAcceptEncoding(header);
    let best = null;
    let bestQ = 0;
    for (const coding of available) {
        const q = accepted.get(coding) ?? accepted.get('*') ?? 0;
        if (q > bestQ) {
            best = coding;
            bestQ = q;
        }
    }
    return accepted.get('identity') > bestQ ? null : best;
};
