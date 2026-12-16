// Feature values for Browser Information: a short SHA-256 summary of each
// group's stable parameters, and one overall value over the groups'.
// Deterministic: the same readings always give the same values.

export const GROUP_VALUE_LENGTH = 8;
export const OVERALL_VALUE_LENGTH = 16;

// JSON with object keys sorted; undefined and non-finite numbers read as null.
export const stableStringify = (value) => {
    if (value === undefined || value === null) return 'null';
    if (typeof value === 'number') return Number.isFinite(value) ? JSON.stringify(value) : 'null';
    if (typeof value !== 'object') return JSON.stringify(value);
    if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
    const keys = Object.keys(value).sort();
    return `{${keys.map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(',')}}`;
};

// Hex SHA-256 of a string; throws where Web Crypto is missing (an insecure page).
export const sha256Hex = async (text) => {
    const subtle = globalThis.crypto?.subtle;
    if (!subtle) throw new Error('Web Crypto unavailable');
    const digest = await subtle.digest('SHA-256', new TextEncoder().encode(text));
    return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
};

// The raw values a group's value covers: `{ <row id>: raw }` over its
// counted rows, nulls kept.
export const groupValueInput = (rows) => Object.fromEntries((rows ?? [])
    .filter((row) => row.hashed)
    .map((row) => [row.id, row.raw ?? null]));

// First GROUP_VALUE_LENGTH hex of the group's counted rows.
export const groupFeatureValue = async (rows) =>
    (await sha256Hex(stableStringify(groupValueInput(rows)))).slice(0, GROUP_VALUE_LENGTH);

// First OVERALL_VALUE_LENGTH hex over `[[group id, value], …]` in `order`;
// groups missing from `values` are left out.
export const overallFeatureValue = async (values, order) => {
    const pairs = order.filter((id) => Object.hasOwn(values, id)).map((id) => [id, values[id] ?? null]);
    return (await sha256Hex(stableStringify(pairs))).slice(0, OVERALL_VALUE_LENGTH);
};

// Short hex digest of one value (a rendering component's readings).
export const valueDigest = async (value) =>
    (await sha256Hex(stableStringify(value))).slice(0, GROUP_VALUE_LENGTH);
