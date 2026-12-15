// Pure network-exit alignment helpers for the Cyber Archetype Atlas:
// checks whether browser timezone and language fit observed exit countries and
// summarizes multi-exit, DNS, WebRTC, and Cloudflare trace snapshots.

import { localProfile } from '../../persona/local-profile.js';
import { ANONYMITY_CODES } from '../../codes/ip.js';

// Anonymizer codes that state a finding; `none` and `*suspected*` do not.
const CONFIRMED_ANONYMITY_CODES = new Set(
    ANONYMITY_CODES.filter((code) => code !== 'none' && !code.includes('suspected')),
);

const normalizeCountry = (code) => {
    const value = String(code || '').trim().toUpperCase();
    return /^[A-Z]{2}$/.test(value) ? value : '';
};

const parseLanguageTag = (rawTag) => {
    const normalized = String(rawTag || '').trim().replace(/_/g, '-');
    if (!normalized) return null;
    try {
        const locale = new Intl.Locale(normalized);
        return {
            language: (locale.language || '').toLowerCase(),
            region: (locale.region || '').toUpperCase(),
        };
    } catch {
        const parts = normalized.split('-');
        const language = /^[a-z]{2,3}$/i.test(parts[0] || '') ? parts[0].toLowerCase() : '';
        const regionPart = parts.slice(1).find((part) => /^[a-z]{2}$/i.test(part));
        const region = regionPart ? regionPart.toUpperCase() : '';
        return language || region ? { language, region } : null;
    }
};

/**
 * Whether an IANA timezone belongs to a country per CLDR or the country's
 * IP card timezones. Returns null when either input is missing.
 */
export const countryFitsTimeZone = (countryCode, timeZone, cardTimezones = []) => {
    const country = normalizeCountry(countryCode);
    const tz = typeof timeZone === 'string' ? timeZone.trim() : '';
    if (!country || !tz) return null;

    const profile = localProfile(country);
    if (profile.timeZones.includes(tz)) return true;
    if (Array.isArray(cardTimezones) && cardTimezones.includes(tz)) return true;
    return false;
};

/**
 * Whether any BCP-47 tag in `languages` matches a country by explicit region
 * subtag or by primary language in `localProfile(countryCode).languages`.
 * Returns null when `countryCode` or `languages` is missing/empty.
 */
export const countryFitsLanguages = (countryCode, languages = []) => {
    const country = normalizeCountry(countryCode);
    if (!country || !Array.isArray(languages)) return null;

    const parsed = languages.map(parseLanguageTag).filter(Boolean);
    if (parsed.length === 0) return null;

    const expectedLanguages = new Set(
        localProfile(country).languages.map((entry) => entry.language.toLowerCase()),
    );
    return parsed.some(({ language, region }) =>
        (region && region === country) || (language && expectedLanguages.has(language)));
};

/**
 * Whether any card's exit is a hosting line or a confirmed anonymizer.
 * `anonymityByIp` maps a card's ip to its anonymity code. Both fields come
 * only from some sources' extended answers; absent ones raise nothing.
 */
export const hasHostingOrAnonymizerExit = (cards = [], anonymityByIp = {}) => cards.some((card) =>
    card?.ipType === 'hosting'
    || CONFIRMED_ANONYMITY_CODES.has(anonymityByIp?.[card?.ip]));

/**
 * Whether the browser blocks WebRTC: false once a STUN server answered, true
 * when every server reported it unavailable, null otherwise (a timeout or an
 * error says nothing about blocking).
 */
const readWebrtcBlocked = (webrtc, servers) => {
    if (servers.length > 0) return false;
    return webrtc?.unavailable === true ? true : null;
};

/**
 * Summarize homepage snapshots (ip, webrtc, dns; persona-normalized),
 * Cloudflare trace, and browser locale into the Route/Craft network-exit
 * features the scorer reads.
 */
export const summarizeNetworkExits = ({ ip, webrtc, dns, trace, browser, anonymityByIp } = {}) => {
    const cards = Array.isArray(ip?.cards) ? ip.cards : [];
    const webrtcServers = Array.isArray(webrtc?.servers) ? webrtc.servers : [];
    const dnsProviders = Array.isArray(dns?.providers) ? dns.providers : [];

    const cardCountries = cards
        .map((card) => normalizeCountry(card?.countryCode))
        .filter(Boolean);
    const exitCountries = [...new Set(cardCountries)];
    const primaryCountry = cardCountries[0] || '';
    const hasMultiCountryExits = exitCountries.length >= 2;

    const hasV4 = cards.some((card) => card?.version === 4);
    const hasV6 = cards.some((card) => card?.version === 6);
    const hasDualStack = hasV4 && hasV6;

    // Group card-reported timezones per country so non-CLDR aliases still align.
    const cardTimezonesByCountry = new Map();
    for (const card of cards) {
        const country = normalizeCountry(card?.countryCode);
        const tz = typeof card?.timezone === 'string' ? card.timezone.trim() : '';
        if (!country || !tz) continue;
        if (!cardTimezonesByCountry.has(country)) cardTimezonesByCountry.set(country, []);
        cardTimezonesByCountry.get(country).push(tz);
    }

    const browserTz = typeof browser?.timeZone === 'string' ? browser.timeZone.trim() : '';
    const tzTargets = exitCountries.length > 0
        ? exitCountries
        : (primaryCountry ? [primaryCountry] : []);
    const tzMatchesExit = !browserTz || tzTargets.length === 0
        ? null
        : tzTargets.some((country) =>
            countryFitsTimeZone(country, browserTz, cardTimezonesByCountry.get(country) || []) === true);

    const primaryLang = Array.isArray(browser?.languages)
        ? browser.languages.find((lang) => typeof lang === 'string' && lang.trim())
        : '';
    const langMatchesExit = !primaryLang || exitCountries.length === 0
        ? null
        : exitCountries.some((country) => countryFitsLanguages(country, [primaryLang]) === true);

    const dnsCountries = [...new Set(
        dnsProviders
            .map((provider) => normalizeCountry(provider?.countryCode))
            .filter(Boolean),
    )];
    // Null without an exit country to compare the resolvers with.
    const dnsCrossBorder = primaryCountry
        ? dnsCountries.some((country) => country !== primaryCountry)
        : null;

    const webrtcRan = Boolean(webrtc && Array.isArray(webrtc.servers));
    const webrtcBlocked = readWebrtcBlocked(webrtc, webrtcServers);
    const exitSet = new Set(exitCountries);
    const webrtcMismatch = exitCountries.length > 0 && webrtcServers.some((server) => {
        const country = normalizeCountry(server?.countryCode);
        return Boolean(country && !exitSet.has(country));
    });

    const isHttp3 = /^(h3|http\/3)$/i.test(String(trace?.httpProtocol || '').trim());

    const hasDatacenterOrProxyIp = hasHostingOrAnonymizerExit(cards, anonymityByIp);

    return {
        exitCountries,
        primaryCountry,
        hasMultiCountryExits,
        hasDualStack,
        tzMatchesExit,
        langMatchesExit,
        dnsCountries,
        dnsCrossBorder,
        webrtcRan,
        webrtcBlocked,
        webrtcMismatch,
        isHttp3,
        hasDatacenterOrProxyIp,
    };
};
