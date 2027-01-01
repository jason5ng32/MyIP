// Pure layer of the Rule Test (RuleTest.vue): run progress, the figures of a
// finished run and the copyable rule snippets of the setup guide. Hostnames
// come from the caller.

import { isValidIP, isIPv6 } from '../ip/valid-ip.js';

// The one route-name placeholder in every snippet; never translated.
export const RULE_POLICY_PLACEHOLDER = 'POLICY';

// Snippet formats, in the order the guide's switch shows them.
export const RULE_SNIPPET_FORMATS = ['rules', 'yaml', 'json', 'hosts'];

// How far a run is: entries that have answered (an IP or an error) of the total.
export const ruleTestProgress = (done, total) => {
    const safeTotal = Math.max(0, total | 0);
    const safeDone = Math.min(safeTotal, Math.max(0, done | 0));
    return {
        done: safeDone,
        pending: safeTotal - safeDone,
        total: safeTotal,
        percent: safeTotal ? Math.round((safeDone / safeTotal) * 100) : 0,
    };
};

// A finished run → its figures: answered / failed entries, how many answered
// over IPv4 / IPv6, distinct exit IPs, regions and networks, and whether every
// answered entry shared one exit. Entries without a valid IP count as failed;
// 'N/A' is the local source's unknown organization, not a network.
export const summarizeRuleTest = (workers = []) => {
    const exits = new Set();
    const countries = new Set();
    const networks = new Set();
    let answered = 0;
    let ipv6Count = 0;
    for (const worker of workers) {
        if (!isValidIP(worker?.ip)) continue;
        answered += 1;
        if (isIPv6(worker.ip)) ipv6Count += 1;
        exits.add(worker.ip);
        if (worker.country_code) countries.add(worker.country_code);
        if (worker.org && worker.org !== 'N/A') networks.add(worker.org);
    }
    return {
        total: workers.length,
        answered,
        failed: workers.length - answered,
        exitCount: exits.size,
        countryCount: countries.size,
        networkCount: networks.size,
        ipv4Count: answered - ipv6Count,
        ipv6Count,
        sameExit: exits.size === 1,
    };
};

// The setup guide's copyable forms of the same hostname list; the JSON one
// is an array with one rule object per line.
export const buildRuleSnippets = (hosts = [], placeholder = RULE_POLICY_PLACEHOLDER) => {
    const rules = hosts.map((host) => `DOMAIN,${host},${placeholder}`);
    return {
        rules: rules.join('\n'),
        yaml: rules.map((line) => `- ${line}`).join('\n'),
        json: hosts.length
            ? `[\n${hosts.map((host) => `  { "domain": [${JSON.stringify(host)}], "outbound": ${JSON.stringify(placeholder)} }`).join(',\n')}\n]`
            : '[]',
        hosts: hosts.join('\n'),
    };
};
