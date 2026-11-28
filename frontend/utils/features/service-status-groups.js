// Splits the Service Status providers into the page's two card groups —
// those reporting issues and the rest. Framework-free; tested in
// tests/service-status-groups.test.js.

// Indicators that put a provider in the issues group, most severe first.
const ISSUE_RANK = { critical: 0, major: 1, minor: 2, maintenance: 3 };

// Any indicator outside the Statuspage vocabulary (missing, failed fetch,
// unexpected string) reads as 'unknown'.
export const normalizeIndicator = (indicator) =>
    (indicator === 'none' || Object.hasOwn(ISSUE_RANK, indicator) ? indicator : 'unknown');

const byName = (a, b) => a.provider.name.localeCompare(b.provider.name, 'en', { sensitivity: 'base' });

// Epoch ms of an overview `latestIssueAt`, or null.
const issueTime = (value) => {
    const ms = typeof value === 'string' ? Date.parse(value) : NaN;
    return Number.isFinite(ms) ? ms : null;
};

// providers: the static list · statusById: id → { indicator, latestIssueAt }
// from the overview. Issues: the newest open incident first; those with none
// (maintenance, a lit indicator without an open incident) after, by severity,
// then name. Operational: by name, unknown last and by name among
// themselves. While loading or after a failed fetch every provider sits in
// the operational group, by name, so cards keep their places once it lands.
export const groupProviders = (providers, statusById = {}, { loading = false, failed = false } = {}) => {
    const entries = providers.map((provider) => {
        const status = loading || failed ? undefined : statusById[provider.id];
        return {
            provider,
            indicator: normalizeIndicator(status?.indicator),
            at: issueTime(status?.latestIssueAt),
        };
    });
    if (loading || failed) {
        return { issues: [], operational: [...entries].sort(byName).map((e) => e.provider) };
    }

    const issues = entries
        .filter((e) => Object.hasOwn(ISSUE_RANK, e.indicator))
        .sort((a, b) => {
            if (a.at !== null || b.at !== null) {
                if (a.at === null) return 1;
                if (b.at === null) return -1;
                if (a.at !== b.at) return b.at - a.at;
            }
            return ISSUE_RANK[a.indicator] - ISSUE_RANK[b.indicator] || byName(a, b);
        });
    const up = entries.filter((e) => e.indicator === 'none').sort(byName);
    const unknown = entries.filter((e) => e.indicator === 'unknown').sort(byName);

    return {
        issues: issues.map((e) => e.provider),
        operational: [...up, ...unknown].map((e) => e.provider),
    };
};
