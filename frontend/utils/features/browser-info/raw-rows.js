// Flattens a nested reading (a rendering component's raw data) into
// `{ key: 'a.b[0]', value }` rows, one leaf per row, for the raw-data view.

export const flattenValue = (value, prefix = '') => {
    const leaf = (text) => [{ key: prefix || '·', value: text }];
    if (value === null || value === undefined || typeof value !== 'object') return leaf(String(value));
    if (Array.isArray(value)) {
        if (!value.length) return leaf('[]');
        return value.flatMap((item, i) => flattenValue(item, prefix ? `${prefix}[${i}]` : `[${i}]`));
    }
    const keys = Object.keys(value);
    if (!keys.length) return leaf('{}');
    return keys.flatMap((key) => flattenValue(value[key], prefix ? `${prefix}.${key}` : key));
};
