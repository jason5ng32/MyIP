// DNS Resolution results → the rows of its two views: "By answer" groups rows
// by the set of records they answer with (order, letter case, IPv6 spelling
// and TXT quoting aside), rows without an answer apart; "By resolver" lists
// each row's records. Addresses carry their owner from `ipInfo`. Display
// values stay as a resolver returned them.
import { formatIPv6, parseIPv6 } from '../ip/ip-math.js';
import { dnsRowStatus } from './dns-resolver-status.js';

// Types whose answers are IP addresses (TTL and ownership apply).
export const ADDRESS_TYPES = new Set(['A', 'AAAA']);

// Types the UDP path sends as one joined string ("10 a., 20 b."); every
// record of both starts with a number, which is where the string splits.
const JOINED_TYPES = new Set(['MX', 'CAA']);
const JOINED_SEPARATOR = /, (?=\d+ )/;

// Types compared case-insensitively: names, plus CAA's tag and CA domain.
const CASELESS_TYPES = new Set(['CNAME', 'NS', 'MX', 'SOA', 'CAA']);

// A TXT value written as quoted character-strings (`"a" "b"`), as some DoH
// endpoints present it; Node returns the same record bare.
const QUOTED_RUN = /^"(?:[^"\\]|\\.)*"(?:\s+"(?:[^"\\]|\\.)*")*$/;
const QUOTED_PART = /"((?:[^"\\]|\\.)*)"/g;

export const unquoteTxt = (value) => {
    if (!QUOTED_RUN.test(value)) return value;
    return [...value.matchAll(QUOTED_PART)].map((match) => match[1].replace(/\\(.)/g, '$1')).join('');
};

// A row's answer as a list of record strings ([] for none).
export const answerValues = (result, type) => {
    if (Array.isArray(result)) return result.filter((value) => typeof value === 'string' && value !== '');
    if (typeof result !== 'string' || result === '' || result === 'N/A') return [];
    return JOINED_TYPES.has(type) ? result.split(JOINED_SEPARATOR).filter(Boolean) : [result];
};

// One record in the form two resolvers' answers compare by.
export const normalizeAnswerValue = (value, type) => {
    const text = value.trim();
    if (type === 'AAAA') {
        const parsed = parseIPv6(text);
        return parsed ? formatIPv6(parsed.value) : text.toLowerCase();
    }
    if (type === 'TXT') return unquoteTxt(text);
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

const recordsOf = (values, type, ipInfo) => values.map((text) => ({ text, owner: ipOwner(text, type, ipInfo) }));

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
