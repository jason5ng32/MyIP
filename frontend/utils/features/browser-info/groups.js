// Browser Information's view model, from one collected snapshot (collect.js)
// plus the test endpoint's trace: the hero card, the encrypted-connection
// card, the five parameter groups, feature support, the fingerprint card and
// the report payload. Locale-free: values and notes carry i18n keys and raw
// readings; the page words them.

import { getZoneUtcOffset } from '../../time-utils.js';
import { resolvePlatform } from './platform.js';
import { keyExchangeKind, formatTlsVersion } from './connection.js';
import { SUPPORT_FEATURES } from './support-features.js';
import { groupFeatureValue, overallFeatureValue, valueDigest } from './feature-value.js';

// Parameter cards on the page, in this order.
export const PARAMETER_GROUPS = Object.freeze(['system', 'language', 'screen', 'hardware', 'privacy']);
// The fingerprint's parts; this order also fixes the overall value.
export const HASHED_GROUPS = Object.freeze(['system', 'language', 'screen', 'hardware', 'privacy', 'features', 'rendering']);

// thumbmarkjs components behind the rendering part, in this order.
export const RENDERING_COMPONENTS = Object.freeze(['canvas', 'webgl', 'audio', 'fonts', 'math', 'speech']);

// ---- value / note / row builders -------------------------------------------

const has = (value) => value !== undefined && value !== null && value !== '';
const na = () => ({ type: 'na' });
const text = (value, mono = false) => (has(value) ? { type: 'text', text: String(value), mono } : na());
const bool = (value, labels) => (typeof value === 'boolean' ? { type: 'bool', value, labels } : na());
const msg = (key, params) => ({ type: 'key', key, ...(params ? { params } : {}) });
const note = (key, params) => ({ key, ...(params ? { params } : {}) });
const size = (w, h) => (Number.isFinite(w) && Number.isFinite(h) ? `${w} × ${h}` : null);
const nameVersionText = (part) => (part?.name ? [part.name, part.version].filter(Boolean).join(' ') : null);

// A row: its value, optional notes (a short second line), and whether its raw
// reading counts toward the group's part of the fingerprint.
const row = (id, value, { hashed = false, raw = null, notes = [] } = {}) => ({
    id, value, notes: notes.filter(Boolean), hashed, raw: raw ?? null,
});

const versionNote = (part) => (part?.name && !part.version ? note('versionNotProvided') : null);

// ---- parameter groups -------------------------------------------------------

const systemGroup = (resolved) => {
    const { browser, os, engine, arch, device, model } = resolved;
    const osNotes = [versionNote(os.primary)];
    if (os.primary?.probableIpad) osNotes.push(note('probablyIpad'));
    else if (os.uaRow) osNotes.push(note(os.uaFrozen ? 'uaFrozen' : 'uaSays', { value: os.uaRow }));
    const rows = [
        row('browser', text(nameVersionText(browser.primary)), {
            hashed: true,
            raw: browser.primary ? { name: browser.primary.name, version: browser.primary.version } : null,
            notes: [
                versionNote(browser.primary),
                browser.uaRow ? note('uaSays', { value: nameVersionText(browser.uaRow) }) : null,
            ],
        }),
        row('engine', text(nameVersionText(engine)), {
            hashed: true,
            raw: engine ? { name: engine.name, version: engine.version } : null,
            notes: [versionNote(engine)],
        }),
        row('os', text(nameVersionText(os.primary)), {
            hashed: true,
            raw: os.primary ? { name: os.primary.name, version: os.primary.version } : null,
            notes: osNotes,
        }),
        row('architecture', text(arch.value), {
            hashed: true, raw: arch.value,
            notes: [arch.uaRow ? note('uaSays', { value: arch.uaRow }) : null],
        }),
    ];
    if (model !== undefined) rows.push(row('model', text(model.value), { hashed: true, raw: model.value }));
    rows.push(row('deviceType', msg(`deviceType.${device.type}`), {
        hashed: true, raw: device.type,
        notes: [device.probable ? note('estimated') : null],
    }));
    return { id: 'system', rows };
};

const languageGroup = (snapshot, languages) => {
    const offset = has(snapshot.timeZone) ? getZoneUtcOffset(snapshot.timeZone) : '';
    return {
        id: 'language',
        rows: [
            row('languages', text(languages.join(', ')), { hashed: true, raw: languages }),
            row('intlLocale', text(snapshot.intlLocale, true), { hashed: true, raw: snapshot.intlLocale }),
            row('timeZone', text(snapshot.timeZone), { hashed: true, raw: snapshot.timeZone }),
            // The offset moves with daylight saving, so it stays out of the fingerprint.
            row('utcOffset', text(offset ? `UTC${offset}` : null)),
            row('dateSample', text(snapshot.dateSample), { hashed: true, raw: snapshot.dateSample }),
            row('numberSample', text(snapshot.numberSample), { hashed: true, raw: snapshot.numberSample }),
        ],
    };
};

const screenGroup = (snapshot) => {
    const s = snapshot.screen ?? {};
    const m = snapshot.media ?? {};
    const physical = Number.isFinite(s.pixelRatio)
        ? size(Math.round(s.width * s.pixelRatio), Math.round(s.height * s.pixelRatio))
        : null;
    const screenSize = size(s.width, s.height);
    const media = (id, value, hashed = false) => row(id, text(value, true), { hashed, raw: value });
    return {
        id: 'screen',
        rows: [
            row('screenSize', text(screenSize), { hashed: true, raw: screenSize }),
            // Changes with page zoom, so it stays out of the fingerprint.
            row('pixelRatio', text(s.pixelRatio), { notes: [Number.isFinite(s.pixelRatio) ? note('zoom') : null] }),
            row('physicalSize', text(physical), { notes: [physical ? note('computed') : null] }),
            row('availSize', text(size(s.availWidth, s.availHeight))),
            row('windowSize', text(size(s.innerWidth, s.innerHeight))),
            row('colorDepth', Number.isFinite(s.colorDepth) ? msg('bits', { n: s.colorDepth }) : na(), {
                hashed: true, raw: s.colorDepth,
            }),
            media('colorGamut', m.gamut, true),
            media('dynamicRange', m.dynamicRange, true),
            media('colorScheme', m.colorScheme),
            media('reducedMotion', m.reducedMotion),
            media('contrast', m.contrast),
            media('forcedColors', m.forcedColors),
        ],
    };
};

const hardwareGroup = (snapshot) => {
    const h = snapshot.hardware ?? {};
    const m = snapshot.media ?? {};
    const hasMemory = Number.isFinite(h.deviceMemory);
    return {
        id: 'hardware',
        rows: [
            row('cores', text(h.cores), { hashed: true, raw: h.cores }),
            // Browsers round device memory and cap it.
            row('deviceMemory', hasMemory ? msg('memory', { n: h.deviceMemory }) : na(), {
                hashed: true, raw: h.deviceMemory, notes: [hasMemory ? note('capped') : null],
            }),
            row('gpu', text(h.gpu), { hashed: true, raw: h.gpu }),
            row('touchPoints', text(snapshot.maxTouchPoints), { hashed: true, raw: snapshot.maxTouchPoints }),
            row('pointer', text(m.pointer, true), { hashed: true, raw: m.pointer }),
            row('hover', text(m.hover, true), { hashed: true, raw: m.hover }),
        ],
    };
};

// navigator.doNotTrack: '1' on, '0' off, null / 'unspecified' unset,
// undefined when the browser no longer has it.
const dntValue = (dnt) => {
    if (dnt === '1') return msg('dnt.on');
    if (dnt === '0') return msg('dnt.off');
    if (dnt === null || dnt === 'unspecified') return msg('dnt.unset');
    return na();
};

const privacyGroup = (snapshot) => {
    const p = snapshot.privacy ?? {};
    return {
        id: 'privacy',
        rows: [
            row('cookies', bool(p.cookieEnabled, 'enabled'), { hashed: true, raw: p.cookieEnabled }),
            row('gpc', bool(p.gpc, 'onOff'), { hashed: true, raw: p.gpc }),
            row('dnt', dntValue(p.doNotTrack), { hashed: true, raw: p.doNotTrack }),
            row('localStorage', bool(p.localStorage, 'available'), { hashed: true, raw: p.localStorage }),
            row('indexedDB', bool(p.indexedDB, 'available'), { hashed: true, raw: p.indexedDB }),
            row('pdfViewer', bool(p.pdfViewer, 'yesNo'), { hashed: true, raw: p.pdfViewer }),
        ],
    };
};

// ---- cards -------------------------------------------------------------------

// Hero: browser name + major version, the full version and engine, five fact
// tiles and the UA string. A tile's `parts` join with " · "; none = not provided.
const heroCard = (snapshot, resolved, languages) => {
    const { browser, os, engine, arch, device } = resolved;
    const s = snapshot.screen ?? {};
    const offset = has(snapshot.timeZone) ? getZoneUtcOffset(snapshot.timeZone) : '';
    const tile = (id, parts, sub = null) => ({
        id, parts: parts.filter((part) => part && (part.key || has(part.text))), sub,
    });
    return {
        name: browser.primary?.name ?? null,
        major: browser.primary?.version?.split('.')[0] ?? null,
        version: browser.primary?.version ?? null,
        // Name only: Blink's version repeats the browser's.
        engine: engine?.name ?? null,
        tiles: [
            tile('system', [{ text: nameVersionText(os.primary) }],
                os.primary?.probableIpad ? note('estimated') : null),
            tile('device', [{ key: `deviceType.${device.type}` }, { text: arch.value }],
                device.probable ? note('estimated') : null),
            tile('screen', [{ text: size(s.width, s.height) }]),
            tile('language', [{ text: languages[0] }]),
            tile('timeZone', [{ text: offset ? `UTC${offset}` : null }],
                has(snapshot.timeZone) ? { text: snapshot.timeZone } : null),
        ],
        ua: snapshot.ua ?? '',
    };
};

// The connection to the test endpoint, or null when its trace didn't answer.
const connectionCard = (trace) => {
    if (!trace) return null;
    return {
        kex: trace.kex ? { kind: keyExchangeKind(trace.kex), raw: trace.kex } : null,
        tls: formatTlsVersion(trace.tls),
    };
};

const featuresCard = (snapshot) => {
    const support = snapshot.features ?? {};
    const items = SUPPORT_FEATURES.map((feature) => ({
        id: feature.id, name: feature.name, raw: support[feature.id] ?? null,
    }));
    return {
        items,
        supported: items.filter((item) => item.raw === true).length,
        total: items.length,
    };
};

const renderingComponents = (components) => {
    if (!components || typeof components !== 'object') return [];
    return RENDERING_COMPONENTS
        .filter((key) => Object.hasOwn(components, key))
        .map((id) => ({ id, raw: components[id], digest: null }));
};

// ---- assembly -------------------------------------------------------------

/**
 * The page model from a collected snapshot and the test endpoint's trace
 * (readConnectionTrace's fields, or null to hide the connection card). The
 * fingerprint is filled in later by withFeatureValues (hashing is async).
 */
export const buildBrowserInfo = (snapshot, { trace = null } = {}) => {
    const resolved = resolvePlatform(snapshot);
    const languages = Array.isArray(snapshot.languages) ? snapshot.languages.filter(has) : [];
    const features = featuresCard(snapshot);
    const components = renderingComponents(snapshot.rendering);

    return {
        hero: heroCard(snapshot, resolved, languages),
        connection: connectionCard(trace),
        groups: [
            systemGroup(resolved),
            languageGroup(snapshot, languages),
            screenGroup(snapshot),
            hardwareGroup(snapshot),
            privacyGroup(snapshot),
        ],
        features,
        fingerprint: {
            overall: null,
            parts: HASHED_GROUPS
                .filter((id) => id !== 'rendering' || components.length)
                .map((id) => ({ id, value: null })),
            components,
        },
        report: reportPayload(snapshot, resolved),
    };
};

// What `browserinfo:finished` carries for the report: the resolved browser /
// OS / engine in the report builder's { name, version } shape.
const reportPayload = (snapshot, resolved) => {
    const part = (value) => (value?.name
        ? { name: value.name, ...(has(value.version) ? { version: value.version } : {}) }
        : undefined);
    const s = snapshot.screen ?? {};
    return {
        userAgent: {
            browser: part(resolved.browser.primary),
            os: part(resolved.os.primary),
            engine: part(resolved.engine),
        },
        otherInfos: {
            timezone: snapshot.timeZone ?? undefined,
            languages: Array.isArray(snapshot.languages) ? snapshot.languages : undefined,
            display: { width: s.width, height: s.height, pixelRatio: s.pixelRatio },
        },
    };
};

// The counted rows of each fingerprint part.
const partRows = (info, id) => {
    if (id === 'features') return info.features.items.map((item) => ({ id: item.id, hashed: true, raw: item.raw }));
    if (id === 'rendering') return info.fingerprint.components.map((item) => ({ id: item.id, hashed: true, raw: item.raw }));
    return info.groups.find((group) => group.id === id).rows;
};

/**
 * The model with the fingerprint filled in: each part's value, the rendering
 * components' digests and the overall value. Left null where Web Crypto is
 * unavailable.
 */
export const withFeatureValues = async (info) => {
    try {
        const parts = await Promise.all(info.fingerprint.parts.map(async (part) => ({
            ...part, value: await groupFeatureValue(partRows(info, part.id)),
        })));
        const components = await Promise.all(info.fingerprint.components.map(async (item) => ({
            ...item, digest: await valueDigest(item.raw),
        })));
        const values = Object.fromEntries(parts.map((part) => [part.id, part.value]));
        const overall = await overallFeatureValue(values, HASHED_GROUPS);
        return { ...info, fingerprint: { overall, parts, components } };
    } catch {
        return info;
    }
};
