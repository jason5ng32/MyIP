// The Cyber Atlas archetype tally: daily counts per archetype code, nothing per visitor.
import { ARCHETYPE_CODES } from '../../common/codes/cyber-atlas.js';

const KNOWN_CODES = new Set(ARCHETYPE_CODES);

export const isArchetypeCode = (code) => KNOWN_CODES.has(code);

// Adds one to today's (server-local) count for the code.
export const recordArchetype = async (query, code) => {
    if (!isArchetypeCode(code)) throw new TypeError(`Unknown archetype: ${code}`);
    await query(`INSERT INTO cyber_atlas_tally (day, code, count) VALUES (CURRENT_DATE, $1, 1)
        ON CONFLICT (day, code) DO UPDATE SET count = cyber_atlas_tally.count + 1`, [code]);
};

// All-time counts: every known code (0 when absent) and their total.
export const sumArchetypes = async (query) => {
    const { rows } = await query('SELECT code, SUM(count)::bigint AS total FROM cyber_atlas_tally GROUP BY code');
    const counts = Object.fromEntries(ARCHETYPE_CODES.map((code) => [code, 0]));
    for (const row of rows) {
        if (isArchetypeCode(row.code)) counts[row.code] = Number(row.total);
    }
    const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
    return { total, counts };
};
