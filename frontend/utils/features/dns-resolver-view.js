// DNS Resolution results → the rows of its two views: "By answer" groups rows
// by the set of records they answer with (order, IPv6 spelling and the letter
// case of names aside), rows without an answer apart; "By resolver" lists each
// row's records. Addresses carry their owner from `ipInfo`. Display values stay
// as the API returned them, an empty TXT record shown as `""`.
import { formatIPv6, parseIPv6 } from '../ip/ip-math.js';
import { dnsRowStatus } from './dns-resolver-status.js';

// Types whose answers are IP addresses (TTL and ownership apply).
export const ADDRESS_TYPES = new Set(['A', 'AAAA']);

// Types compared case-insensitively as a whole.
const CASELESS_TYPES = new Set(['CNAME', 'NS', 'MX', 'SOA']);

// `<flags> <tag> <value>`, and the tags whose value starts with a CA domain.
const CAA_RECORD = /^(\d+)\s+(\S+)\s+(.+)$/s;
const CAA_DOMAIN_TAGS = new Set(['issue', 'issuewild']);

// A row's answer as a list of record strings ([] for none). An empty TXT
// record is a record.
export const answerValues = (result, type) => {
    if (Array.isArray(result)) return result.filter((value) => typeof value === 'string' && (value !== '' || type === 'TXT'));
    return typeof result !== 'string' || result === '' || result === 'N/A' ? [] : [result];
};

// Only a CAA record's tag and its CA domain (up to the first `;`) ignore case.
const normalizeCaa = (text) => {
    const match = CAA_RECORD.exec(text);
    if (!match) return text;
    const [, flags, rawTag, value] = match;
    const tag = rawTag.toLowerCase();
    if (!CAA_DOMAIN_TAGS.has(tag)) return `${flags} ${tag} ${value}`;
    const [domain] = value.split(';', 1);
    return `${flags} ${tag} ${domain.toLowerCase()}${value.slice(domain.length)}`;
};

// One record in the form two resolvers' answers compare by; TXT is free text,
// compared exactly as received.
export const normalizeAnswerValue = (value, type) => {
    if (type === 'TXT') return value;
    const text = value.trim();
    if (type === 'AAAA') {
        const parsed = parseIPv6(text);
        return parsed ? formatIPv6(parsed.value) : text.toLowerCase();
    }
    if (type === 'CAA') return normalizeCaa(text);
    if (CASELESS_TYPES.has(type)) return text.replace(/\s+/g, ' ').toLowerCase();
    return text;
};

// Order-insensitive, deduped key of an answer set.
export const answerKey = (values, type) =>
    JSON.stringify([...new Set(values.map((value) => normalizeAnswerValue(value, type)))].sort());

// Rows → `{ groups: [{ key, values, rows }], failed: [row] }`. Groups run by
// resolver count, then first appearance; `values` are the first row's,
// deduped. A row reporting ok without records counts as nodata.
export const groupDnsAnswers = (rows, type) => {
    const groups = new Map();
    const failed = [];
    for (const row of Array.isArray(rows) ? rows : []) {
        const status = dnsRowStatus(row);
        const values = status === 'ok' ? answerValues(row.result, type) : [];
        if (!values.length) {
            failed.push(status === 'ok' ? { ...row, status: 'nodata' } : row);
            continue;
        }
        const key = answerKey(values, type);
        const group = groups.get(key);
        if (group) group.rows.push(row);
        else groups.set(key, { key, values: [...new Set(values)], rows: [row] });
    }
    // Map iteration is insertion order, so a stable sort keeps first appearance.
    const sorted = [...groups.values()].sort((a, b) => b.rows.length - a.rows.length);
    return { groups: sorted, failed };
};

// Who an answered IP belongs to, from the response's `ipInfo`: null for
// other record types and for IPs it has no entry for (0.0.0.0, …).
export const ipOwner = (value, type, ipInfo) => {
    if (!ADDRESS_TYPES.has(type) || !ipInfo || typeof ipInfo !== 'object' || !Object.hasOwn(ipInfo, value)) return null;
    const { country = null, asn = null, org = null } = ipInfo[value] ?? {};
    return { country, asn, org };
};

// `key` is the value itself: an empty TXT and one holding two quote characters
// share a `text`.
const recordsOf = (values, type, ipInfo) => values.map((value) => ({
    key: value,
    text: type === 'TXT' && value === '' ? '""' : value,
    owner: ipOwner(value, type, ipInfo),
}));

// "By answer": each group's records with their owners.
export const answerGroupTables = (groups, type, ipInfo) => groups.map((group) => ({
    key: group.key,
    rows: group.rows,
    records: recordsOf(group.values, type, ipInfo),
}));

// "By resolver": one entry per row, in response order. An answered row
// carries one record per table row (its resolver and TTL cells span them all);
// a row without an answer has no records and `failed: true`.
export const resolverTableRows = (rows, type, ipInfo) => (Array.isArray(rows) ? rows : []).map((row) => {
    const values = dnsRowStatus(row) === 'ok' ? [...new Set(answerValues(row.result, type))] : [];
    return {
        key: `${row.id}-${row.type}`,
        row: values.length || dnsRowStatus(row) !== 'ok' ? row : { ...row, status: 'nodata' },
        failed: values.length === 0,
        records: recordsOf(values, type, ipInfo),
        ttl: Number.isFinite(row.ttl) && row.ttl >= 0 ? row.ttl : null,
    };
});
