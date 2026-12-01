// One-line summary of the /api/service-status overview for the Pulse panel:
// how many providers report a problem, never which or out of how many.
// Maintenance and `unknown` (upstream unreachable) are not problems.

const ISSUE_INDICATORS = new Set(['minor', 'major', 'critical']);

// Overview payload → { issues } or null when there is nothing to say (no
// providers, or every one unknown).
export const summarizeServiceStatus = (overview) => {
    const providers = Array.isArray(overview?.providers) ? overview.providers : [];
    if (!providers.some((p) => p?.indicator && p.indicator !== 'unknown')) return null;
    return { issues: providers.filter((p) => ISSUE_INDICATORS.has(p?.indicator)).length };
};
