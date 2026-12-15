// Unit tests for the Cyber Archetype Atlas static registry, 4-axis
// scoring engine, and network/probe pure helpers.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
    ATLAS_AXES,
    ATLAS_CLANS,
    CYBER_ARCHETYPES,
    ARCHETYPE_BY_CODE,
    ATLAS_SIGNAL_IDS,
    ATLAS_SIGNAL_SET,
} from '../frontend/data/cyber-atlas.js';
import { evaluateArchetype } from '../frontend/utils/features/cyber-atlas/scorer.js';
import {
    countryFitsTimeZone,
    countryFitsLanguages,
    hasHostingOrAnonymizerExit,
    summarizeNetworkExits,
} from '../frontend/utils/features/cyber-atlas/place.js';
import {
    BUILT_IN_WALLET_RDNS,
    classifyGpuTier,
    isRendererMasked,
    detectBrowserFlavor,
    detectExtensionHints,
    isCanvasNoisy,
    isHostCandidateMasked,
    isWalletDetected,
    pollUntil,
    probeCosmeticAdblock,
    runCyberAtlasProbes,
} from '../frontend/utils/features/cyber-atlas/probes.js';

const EXPECTED_ORDER = [
    'RSHT', 'RSHV', 'RSLT', 'RSLV',
    'ROHT', 'ROHV', 'ROLT', 'ROLV',
    'NSHT', 'NSHV', 'NSLT', 'NSLV',
    'NOHT', 'NOHV', 'NOLT', 'NOLV',
];

// Reusable building blocks for constructing all 16 archetypes combinations.
const ROUTE_FIXTURES = {
    N: {
        ip: { cards: [{ source: 'cf', ip: '203.0.113.10', countryCode: 'JP', ipType: 'residential', version: 4 }] },
        webrtc: { servers: [{ ip: '203.0.113.10', countryCode: 'JP' }] },
        dns: { providers: [{ name: 'isp', ip: '203.0.113.53', countryCode: 'JP' }] },
        trace: { available: true, country: 'JP', httpProtocol: 'http/2' },
        browser: { timeZone: 'Asia/Tokyo', languages: ['ja-JP', 'ja'] },
    },
    R: {
        ip: {
            cards: [
                { source: 'a', ip: '203.0.113.10', countryCode: 'JP', ipType: 'residential', version: 4 },
                { source: 'b', ip: '198.51.100.20', countryCode: 'US', ipType: 'hosting', version: 4 },
            ],
        },
        webrtc: { servers: [{ ip: '203.0.113.10', countryCode: 'JP' }] },
        dns: { providers: [{ name: 'resolver', ip: '198.51.100.53', countryCode: 'SG' }] },
        trace: { available: true, country: 'US', httpProtocol: 'h3' },
        browser: { timeZone: 'Asia/Tokyo', languages: ['ja-JP'] },
    },
};

// WebRTC snapshots without an answer, as the persona collector holds them.
const WEBRTC_BLOCKED = { servers: [], unavailable: true };
const WEBRTC_TIMED_OUT = { servers: [], unavailable: false };

const STANCE_FIXTURES = {
    O: {
        privacy: {
            adblockCosmeticHidden: false,
            gpc: false,
            dnt: false,
            cookiesEnabled: true,
            canvasRandomized: false,
            webglMasked: false,
            hostCandidateMasked: true, // stock Chrome default mDNS must stay Open
        },
        webrtcBlocked: false,
    },
    S: {
        privacy: {
            adblockCosmeticHidden: true,
            gpc: true,
            dnt: false,
            cookiesEnabled: true,
            canvasRandomized: true,
            webglMasked: true,
            hostCandidateMasked: true,
        },
        webrtcBlocked: true,
    },
};

const RIG_FIXTURES = {
    L: {
        screen: {
            physicalWidth: 1366,
            isExtended: false,
            refreshHz: 60,
            gamut: 'srgb',
            hdr: false,
            finePointer: true,
            touchPoints: 0,
        },
        hardware: {
            cores: 4,
            gpuTier: 'low',
            isMobileOS: false,
        },
    },
    H: {
        screen: {
            physicalWidth: 3840,
            isExtended: true,
            refreshHz: 144,
            gamut: 'p3',
            hdr: true,
            finePointer: true,
            touchPoints: 0,
        },
        hardware: {
            cores: 16,
            gpuTier: 'high',
            isMobileOS: false,
        },
    },
};

const CRAFT_FIXTURES = {
    V: {
        darkScheme: false,
        reducedMotion: false,
        customFontScale: false,
        devFonts: [],
        designFonts: [],
        extensions: { categories: [], count: 0 },
        browserFlavor: { isGeekBrowser: false },
        localHour: 14,
    },
    T: {
        darkScheme: true,
        reducedMotion: false,
        customFontScale: false,
        devFonts: ['JetBrains Mono', 'Fira Code'],
        designFonts: ['Inter', 'SF Pro'],
        extensions: { categories: ['devtools', 'theme'], count: 2 },
        browserFlavor: { isGeekBrowser: true },
        localHour: 2,
    },
};

// Evaluator input from a Route fixture: the snapshots as the persona
// collector holds them, plus trace and browser.
const routeInput = ({ ip, webrtc, dns, trace, browser }) => ({
    snapshots: { ipinfo: ip, webrtc, dnsleak: dns },
    trace,
    browser,
});

const buildFixtureForCode = (code) => {
    const [routeLetter, stanceLetter, rigLetter, craftLetter] = code;
    const route = ROUTE_FIXTURES[routeLetter];
    const stance = STANCE_FIXTURES[stanceLetter];
    const rig = RIG_FIXTURES[rigLetter];
    const craft = CRAFT_FIXTURES[craftLetter];

    return {
        ...routeInput({ ...route, webrtc: stance.webrtcBlocked ? WEBRTC_BLOCKED : route.webrtc }),
        localProbes: {
            screen: rig.screen,
            hardware: rig.hardware,
            privacy: stance.privacy,
            craft,
        },
    };
};

// --- Registry tests ---------------------------------------------------------

describe('cyber-atlas static registry', () => {
    it('defines 4 frozen axes in [N|R][O|S][L|H][V|T] order', () => {
        assert.ok(Object.isFrozen(ATLAS_AXES));
        assert.deepEqual(
            ATLAS_AXES.map((a) => [a.key, a.low, a.high]),
            [
                ['route', 'N', 'R'],
                ['stance', 'O', 'S'],
                ['rig', 'L', 'H'],
                ['craft', 'V', 'T'],
            ],
        );
    });

    it('defines 4 frozen clans with complete palettes', () => {
        assert.ok(Object.isFrozen(ATLAS_CLANS));
        assert.deepEqual(Object.keys(ATLAS_CLANS), ['RS', 'RO', 'NS', 'NO']);
        for (const [id, clan] of Object.entries(ATLAS_CLANS)) {
            assert.equal(clan.id, id);
            assert.deepEqual(clan.axes, [id[0], id[1]]);
            for (const token of ['primary', 'secondary', 'light', 'deep', 'softBg', 'softBorder']) {
                assert.equal(typeof clan.palette[token], 'string');
                assert.ok(clan.palette[token].length > 0, `${id}.palette.${token}`);
            }
        }
    });

    it('defines all 16 unique archetypes in clan order with consistent axis letters', () => {
        assert.ok(Object.isFrozen(CYBER_ARCHETYPES));
        assert.equal(CYBER_ARCHETYPES.length, 16);
        assert.deepEqual(CYBER_ARCHETYPES.map((s) => s.code), EXPECTED_ORDER);
        assert.equal(ARCHETYPE_BY_CODE.size, 16);

        for (const archetype of CYBER_ARCHETYPES) {
            assert.equal(ARCHETYPE_BY_CODE.get(archetype.code), archetype);
            assert.equal(archetype.clan, archetype.code.slice(0, 2));
            assert.ok(archetype.clan in ATLAS_CLANS);

            // Letters stay consistent across all 4 axes.
            for (let i = 0; i < ATLAS_AXES.length; i += 1) {
                const axis = ATLAS_AXES[i];
                const expectedLetter = archetype.code[i];
                assert.equal(archetype.letters[axis.key], expectedLetter);
            }
        }
    });

    it('exports a non-empty frozen ATLAS_SIGNAL_IDS registry matching ATLAS_SIGNAL_SET and cyber-atlas/en.json', async () => {
        const fs = await import('node:fs');
        const enPack = JSON.parse(fs.readFileSync(new URL('../frontend/locales/cyber-atlas/en.json', import.meta.url), 'utf8'));
        assert.ok(Object.isFrozen(ATLAS_SIGNAL_IDS));
        assert.ok(ATLAS_SIGNAL_IDS.length >= 30);
        assert.equal(ATLAS_SIGNAL_SET.size, ATLAS_SIGNAL_IDS.length);
        for (const id of ATLAS_SIGNAL_IDS) {
            assert.match(id, /^[a-z0-9_]+$/);
            assert.equal(typeof enPack.cyberatlas?.signals?.[id], 'string', `en.json missing signal ${id}`);
        }
        for (const archetype of CYBER_ARCHETYPES) {
            assert.equal(typeof enPack.cyberatlas?.archetypes?.[archetype.code]?.name, 'string');
            assert.equal(typeof enPack.cyberatlas?.archetypes?.[archetype.code]?.quote, 'string');
            assert.equal(typeof enPack.cyberatlas?.archetypes?.[archetype.code]?.portrait, 'string');
        }
    });
});

// --- Scorer tests -----------------------------------------------------------

describe('evaluateArchetype', () => {
    it('reaches every single one of the 16 archetypes and emits only registered signals', () => {
        for (const code of EXPECTED_ORDER) {
            const result = evaluateArchetype(buildFixtureForCode(code));
            assert.equal(result.code, code);
            assert.equal(result.clan, code.slice(0, 2));
            assert.equal(result.archetype, ARCHETYPE_BY_CODE.get(code));
            assert.equal(result.axisList.length, 4);

            for (const axis of result.axisList) {
                assert.ok(axis.score >= 5 && axis.score <= 97);
                assert.ok(axis.pct >= 51 && axis.pct <= 97);
                assert.equal(axis.letter, axis.isHigh ? axis.high : axis.low);
                assert.ok(axis.signals.length >= 1 && axis.signals.length <= 3, `${code}.${axis.key} signals`);
                for (const signalId of axis.signals) {
                    assert.ok(ATLAS_SIGNAL_SET.has(signalId), `unregistered signal: ${signalId}`);
                }
            }
        }
    });

    it('is deterministic across repeated calls with identical inputs', () => {
        const input = buildFixtureForCode('RSHT');
        const first = evaluateArchetype(input);
        const second = evaluateArchetype(input);
        assert.deepEqual(first, second);
    });

    it('handles missing or partial inputs gracefully without throwing', () => {
        for (const input of [undefined, null, {}, { localProbes: {} }, { snapshots: { ipinfo: { cards: [] } } }]) {
            const result = evaluateArchetype(input);
            assert.ok(ARCHETYPE_BY_CODE.has(result.code));
            for (const axis of result.axisList) {
                assert.ok(axis.score >= 5 && axis.score <= 97);
                assert.ok(axis.pct >= 51 && axis.pct <= 97);
            }
        }
    });

    it('keeps stock Chrome with default mDNS host masking and dark mode as Open (O) and Vanilla (V)', () => {
        const result = evaluateArchetype({
            ...routeInput(ROUTE_FIXTURES.N),
            localProbes: {
                screen: RIG_FIXTURES.L.screen,
                hardware: RIG_FIXTURES.L.hardware,
                privacy: STANCE_FIXTURES.O.privacy,
                craft: {
                    ...CRAFT_FIXTURES.V,
                    darkScheme: true,
                },
            },
        });
        assert.equal(result.axes.stance.letter, 'O');
        assert.equal(result.axes.craft.letter, 'V');
        assert.equal(result.code, 'NOLV');
    });

    it('accepts anti-fingerprint clamped hardware as-is: Stance rises to S while Rig stays L', () => {
        const result = evaluateArchetype({
            ...routeInput({ ...ROUTE_FIXTURES.N, webrtc: WEBRTC_BLOCKED }),
            localProbes: {
                screen: {
                    physicalWidth: 1000,
                    isExtended: false,
                    refreshHz: 60,
                    gamut: 'srgb',
                    hdr: false,
                    finePointer: true,
                    touchPoints: 0,
                },
                hardware: {
                    cores: 2, // spoofed/clamped by RFP
                    gpuTier: 'low',
                    isMobileOS: false,
                },
                privacy: {
                    adblockCosmeticHidden: true,
                    gpc: true,
                    dnt: true,
                    cookiesEnabled: false,
                    canvasRandomized: true,
                    webglMasked: true,
                    hostCandidateMasked: true,
                },
                craft: CRAFT_FIXTURES.V,
            },
        });
        assert.equal(result.axes.stance.letter, 'S');
        assert.ok(result.axes.stance.score >= 85);
        assert.equal(result.axes.rig.letter, 'L');
        assert.ok(result.axes.rig.score < 50);
    });

    it('keeps a 120Hz P3 flagship phone in Light (L) posture', () => {
        const result = evaluateArchetype({
            ...routeInput(ROUTE_FIXTURES.N),
            localProbes: {
                screen: {
                    physicalWidth: 1179,
                    isExtended: false,
                    refreshHz: 120,
                    gamut: 'p3',
                    hdr: true,
                    finePointer: false,
                    touchPoints: 5,
                },
                hardware: {
                    cores: 8,
                    gpuTier: 'mid',
                    isMobileOS: true,
                },
                privacy: STANCE_FIXTURES.O.privacy,
                craft: CRAFT_FIXTURES.V,
            },
        });
        assert.equal(result.axes.rig.letter, 'L');
        assert.ok(result.axes.rig.signals.includes('touch_mobile_posture'));
    });

    it('flips Craft to Tinkered (T) when dark mode combines with coding fonts or utility extensions', () => {
        const result = evaluateArchetype({
            ...routeInput(ROUTE_FIXTURES.N),
            localProbes: {
                screen: RIG_FIXTURES.L.screen,
                hardware: RIG_FIXTURES.L.hardware,
                privacy: STANCE_FIXTURES.O.privacy,
                craft: {
                    ...CRAFT_FIXTURES.V,
                    darkScheme: true,
                    devFonts: ['JetBrains Mono'],
                },
            },
        });
        assert.equal(result.axes.craft.letter, 'T');
        assert.ok(result.axes.craft.signals.includes('coding_font_stack'));
        assert.ok(result.axes.craft.signals.includes('dark_mode_habit'));
    });

    const craftOnly = (craft) => evaluateArchetype({
        ...routeInput(ROUTE_FIXTURES.N),
        localProbes: { ...RIG_FIXTURES.L, privacy: STANCE_FIXTURES.O.privacy, craft },
    }).axes.craft;

    it('adds a small Craft nudge for an installed PWA', () => {
        const plain = craftOnly(CRAFT_FIXTURES.V);
        const pwa = craftOnly({ ...CRAFT_FIXTURES.V, installedPwa: true });
        assert.equal(pwa.score - plain.score, 8);
        assert.equal(pwa.letter, 'V', 'never flips Craft on its own');
    });

    it('counts theme, writing and translator hints as utility extensions', () => {
        const base = craftOnly(CRAFT_FIXTURES.V);
        for (const category of ['theme', 'writing', 'translator', 'extension-resource']) {
            const axis = craftOnly({ ...CRAFT_FIXTURES.V, extensions: { categories: [category], count: 1 } });
            assert.equal(axis.score - base.score, 18, category);
            assert.ok(!axis.signals.includes('clean_no_extensions'), category);
        }
    });

    it('reads an unmeasured canvas as neither standard nor shielded', () => {
        const stanceOnly = (privacy) => evaluateArchetype({
            ...routeInput(ROUTE_FIXTURES.N),
            localProbes: { ...RIG_FIXTURES.L, privacy, craft: CRAFT_FIXTURES.V },
        }).axes.stance;
        const measured = stanceOnly(STANCE_FIXTURES.O.privacy);
        const unmeasured = stanceOnly({ ...STANCE_FIXTURES.O.privacy, canvasRandomized: null });
        assert.ok(measured.signals.includes('standard_canvas'));
        assert.ok(!unmeasured.signals.includes('standard_canvas'));
        assert.ok(!unmeasured.signals.includes('canvas_shield'));
        assert.equal(unmeasured.score, measured.score);
    });

    it('reads unmeasured fonts as neither system default nor a stack', () => {
        const unmeasured = craftOnly({ ...CRAFT_FIXTURES.V, devFonts: null, designFonts: null });
        const measured = craftOnly(CRAFT_FIXTURES.V);
        assert.ok(measured.signals.includes('system_default_fonts'));
        assert.ok(!unmeasured.signals.includes('system_default_fonts'));
        assert.equal(unmeasured.score, measured.score);
    });

    it('weighs no extension traces at 14 among the Vanilla signals', () => {
        const axis = craftOnly({
            ...CRAFT_FIXTURES.V,
            devFonts: ['Fira Code'], // drops system_default_fonts
        });
        // mainstream_stock_browser (20) now outranks it.
        assert.equal(axis.signals[0], 'mainstream_stock_browser');
    });
});

// --- Network exit & place pure helpers --------------------------------------

describe('place.js pure helpers', () => {
    it('matches country timezones via CLDR and card-reported fallbacks', () => {
        assert.equal(countryFitsTimeZone('JP', 'Asia/Tokyo'), true);
        assert.equal(countryFitsTimeZone('JP', 'America/New_York'), false);
        assert.equal(countryFitsTimeZone('JP', 'Etc/Custom', ['Etc/Custom']), true);
        assert.equal(countryFitsTimeZone('', 'Asia/Tokyo'), null);
        assert.equal(countryFitsTimeZone('JP', ''), null);
    });

    it('matches country languages by region subtag or primary CLDR language', () => {
        assert.equal(countryFitsLanguages('JP', ['ja-JP']), true);
        assert.equal(countryFitsLanguages('JP', ['ja']), true);
        assert.equal(countryFitsLanguages('JP', ['en-JP']), true);
        assert.equal(countryFitsLanguages('JP', ['en-US']), false);
        assert.equal(countryFitsLanguages('JP', []), null);
        assert.equal(countryFitsLanguages('', ['en-US']), null);
    });

    it('raises the hosting / anonymizer exit from line type or a confirmed anonymity code', () => {
        const cards = [
            { ip: '203.0.113.10', countryCode: 'JP', ipType: 'residential', version: 4 },
            { ip: '198.51.100.20', countryCode: 'JP', version: 4 },
        ];
        // A source with both fields.
        assert.equal(hasHostingOrAnonymizerExit(cards, { '198.51.100.20': 'vpn' }), true);
        assert.equal(hasHostingOrAnonymizerExit(cards, { '203.0.113.10': 'tor' }), true);
        assert.equal(hasHostingOrAnonymizerExit(cards, { '203.0.113.10': 'detected' }), true);
        assert.equal(hasHostingOrAnonymizerExit(cards, { '203.0.113.10': 'none' }), false);
        for (const code of ['vpn_suspected', 'proxy_suspected', 'suspected_residential']) {
            assert.equal(hasHostingOrAnonymizerExit(cards, { '203.0.113.10': code }), false, code);
        }
        // Only a line type.
        assert.equal(hasHostingOrAnonymizerExit([{ ip: '198.51.100.20', ipType: 'hosting' }]), true);
        assert.equal(hasHostingOrAnonymizerExit([{ ip: '198.51.100.20', ipType: 'business' }]), false);
        // Neither field, or a gated card: nothing raised, nothing thrown.
        assert.equal(hasHostingOrAnonymizerExit([{ ip: '198.51.100.20', countryCode: 'JP' }]), false);
        assert.equal(hasHostingOrAnonymizerExit([{ ip: '198.51.100.20' }], undefined), false);
        assert.equal(hasHostingOrAnonymizerExit([]), false);
        // A code for an IP no card holds counts for nothing.
        assert.equal(hasHostingOrAnonymizerExit(cards, { '192.0.2.1': 'vpn' }), false);
    });

    it('scores the hosting / anonymizer exit on Route without a low signal when absent', () => {
        const native = routeInput(ROUTE_FIXTURES.N);
        const plain = evaluateArchetype(native);
        const flagged = evaluateArchetype({ ...native, anonymityByIp: { '203.0.113.10': 'vpn' } });
        assert.equal(flagged.networkSummary.hasDatacenterOrProxyIp, true);
        assert.equal(flagged.axes.route.score - plain.axes.route.score, 24);
        assert.equal(plain.networkSummary.hasDatacenterOrProxyIp, false);
        assert.ok(!plain.axes.route.signals.includes('datacenter_or_proxy_exit'));
    });

    it('compares DNS with no exit country as unknown, on neither side of Route', () => {
        const noExit = {
            ...ROUTE_FIXTURES.N,
            ip: { cards: [{ source: 'cf', ip: '203.0.113.10', version: 4 }] },
        };
        const summary = summarizeNetworkExits(noExit);
        assert.equal(summary.primaryCountry, '');
        assert.deepEqual(summary.dnsCountries, ['JP']);
        assert.equal(summary.dnsCrossBorder, null);

        const route = evaluateArchetype(routeInput(noExit)).axes.route;
        assert.ok(!route.signals.includes('local_dns_aligned'));
        assert.ok(!route.signals.includes('dns_cross_border'));
        const crossBorderDns = evaluateArchetype(routeInput({
            ...noExit,
            dns: { providers: [{ name: 'resolver', ip: '198.51.100.53', countryCode: 'SG' }] },
        })).axes.route;
        assert.equal(crossBorderDns.score, route.score, 'no score either way');
    });

    it('keeps DNS against a known exit true / false, false with no resolver country', () => {
        assert.equal(summarizeNetworkExits({ ...ROUTE_FIXTURES.N, dns: { providers: [] } }).dnsCrossBorder, false);
        assert.equal(summarizeNetworkExits({
            ...ROUTE_FIXTURES.N,
            dns: { providers: [{ name: 'resolver', ip: '198.51.100.53', countryCode: 'SG' }] },
        }).dnsCrossBorder, true);
    });

    it('summarizes a single-country native connection accurately', () => {
        const summary = summarizeNetworkExits(ROUTE_FIXTURES.N);
        assert.equal(summary.primaryCountry, 'JP');
        assert.equal(summary.hasMultiCountryExits, false);
        assert.equal(summary.tzMatchesExit, true);
        assert.equal(summary.langMatchesExit, true);
        assert.equal(summary.dnsCrossBorder, false);
        assert.equal(summary.webrtcRan, true);
        assert.equal(summary.webrtcBlocked, false);
        assert.equal(summary.webrtcMismatch, false);
        assert.equal(summary.hasDatacenterOrProxyIp, false);
    });

    it('detects multi-country exits, HTTP/3, cross-border DNS, dual-stack, and blocked WebRTC', () => {
        const summary = summarizeNetworkExits({
            ...ROUTE_FIXTURES.R,
            ip: {
                cards: [
                    ...ROUTE_FIXTURES.R.ip.cards,
                    { source: 'c', ip: '2001:db8::1', countryCode: 'US', ipType: 'hosting', version: 6 },
                ],
            },
            webrtc: WEBRTC_BLOCKED,
        });
        assert.equal(summary.hasMultiCountryExits, true);
        assert.equal(summary.hasDualStack, true);
        assert.equal(summary.dnsCrossBorder, true);
        assert.equal(summary.webrtcRan, true);
        assert.equal(summary.webrtcBlocked, true);
        assert.equal(summary.isHttp3, true);
        assert.equal(summary.hasDatacenterOrProxyIp, true);
    });

    it('reads WebRTC without an answer as unknown unless every server was unavailable', () => {
        const blocked = (webrtc) => summarizeNetworkExits({ ...ROUTE_FIXTURES.N, webrtc }).webrtcBlocked;
        assert.equal(blocked(WEBRTC_BLOCKED), true);
        assert.equal(blocked(WEBRTC_TIMED_OUT), null);
        assert.equal(blocked({ servers: [] }), null);
        assert.equal(blocked(null), null, 'never run');
        assert.equal(blocked(ROUTE_FIXTURES.N.webrtc), false);
    });

    it('gives a WebRTC timeout no Stance signal and no score', () => {
        const stanceWith = (webrtc) => evaluateArchetype({
            ...routeInput({ ...ROUTE_FIXTURES.N, webrtc }),
            localProbes: { privacy: STANCE_FIXTURES.O.privacy },
        }).axes.stance;
        const open = stanceWith(ROUTE_FIXTURES.N.webrtc);
        const timedOut = stanceWith(WEBRTC_TIMED_OUT);
        assert.equal(timedOut.score, open.score);
        assert.equal(timedOut.letter, 'O');
        assert.ok(open.signals.includes('webrtc_open'));
        assert.ok(!timedOut.signals.includes('webrtc_open'));
        assert.ok(!timedOut.signals.includes('webrtc_blocked'));
        assert.equal(stanceWith(WEBRTC_BLOCKED).score, open.score + 26);
    });
});

// --- Local probe pure classifiers -------------------------------------------

describe('probes.js pure helpers', () => {
    it('classifies GPU renderer tiers into high / mid / low / unknown', () => {
        assert.equal(classifyGpuTier('ANGLE (NVIDIA, NVIDIA GeForce RTX 4090 Direct3D11)'), 'high');
        assert.equal(classifyGpuTier('Apple M3 Max'), 'high');
        assert.equal(classifyGpuTier('AMD Radeon RX 7900 XTX'), 'high');
        assert.equal(classifyGpuTier('Apple M2'), 'mid');
        assert.equal(classifyGpuTier('Intel(R) Iris(R) Xe Graphics'), 'mid');
        assert.equal(classifyGpuTier('Google SwiftShader'), 'low');
        assert.equal(classifyGpuTier('Adreno (TM) 740'), 'low');
        assert.equal(classifyGpuTier('Apple GPU'), 'unknown');
        assert.equal(classifyGpuTier(''), 'unknown');
    });

    it('detects masked or software-clamped WebGL renderers', () => {
        assert.equal(isRendererMasked('WebKit WebGL', { hasWebGL: true }), true);
        assert.equal(isRendererMasked('Mozilla', { hasWebGL: true }), true);
        assert.equal(isRendererMasked('Google SwiftShader', { hasWebGL: true }), true);
        assert.equal(isRendererMasked('', { hasWebGL: true }), true);
        assert.equal(isRendererMasked('', { hasWebGL: false }), false);
        assert.equal(isRendererMasked('Apple M3 Pro', { hasWebGL: true }), false);
    });

    it('classifies mainstream vs geek browser flavors', () => {
        const geek = (args) => detectBrowserFlavor(args).isGeekBrowser;
        assert.equal(geek({
            ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36',
        }), false);
        assert.equal(geek({ ua: 'Mozilla/5.0 AppleWebKit/605.1.15 Version/18.1 Safari/605.1.15' }), false);
        assert.equal(geek({ ua: 'Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0' }), false);
        assert.equal(geek({ ua: 'Chrome/131.0.0.0', hasBraveGlobal: true }), true);
        assert.equal(geek({ ua: 'Mozilla/5.0 Gecko/20100101 Firefox/133.0' }), true);
        assert.equal(geek({ ua: 'Chrome/131.0.0.0 Safari/537.36 Vivaldi/7.0' }), true);
        assert.equal(geek({ ua: 'Chrome/132.0.0.0 Canary Safari/537.36' }), true);
        assert.equal(geek(), false);
    });

    it('categorizes page-side extension hints cleanly', () => {
        assert.deepEqual(detectExtensionHints(), { categories: [], count: 0 });
        const detected = detectExtensionHints({
            globals: { __VUE_DEVTOOLS_GLOBAL_HOOK__: true },
            hasWallet: true,
            hasThemeDom: true,
            hasWritingDom: true,
            hasTranslatorDom: true,
            hasExtensionUrlDom: true,
        });
        assert.deepEqual(detected.categories, [
            'devtools',
            'wallet',
            'theme',
            'writing',
            'translator',
            'extension-resource',
        ]);
        assert.equal(detected.count, 6);
        // Wallet presence comes from isWalletDetected, not from a raw global.
        assert.deepEqual(detectExtensionHints({ globals: { ethereum: true } }).categories, []);
    });

    it('counts announced EIP-6963 wallets except browser built-ins', () => {
        assert.equal(isWalletDetected(), false);
        assert.equal(isWalletDetected({ rdns: ['io.metamask'] }), true);
        assert.equal(isWalletDetected({ rdns: ['com.brave.wallet'] }), false);
        assert.equal(isWalletDetected({ rdns: ['COM.BRAVE.WALLET', 'io.rabby'] }), true);
        for (const id of BUILT_IN_WALLET_RDNS) assert.equal(isWalletDetected({ rdns: [id] }), false, id);
        // Announcements win over legacy globals: a built-in's global is not re-counted.
        assert.equal(isWalletDetected({ rdns: ['com.brave.wallet'], walletGlobals: [{ isBraveWallet: false }] }), false);
    });

    it('falls back to wallet globals, skipping Brave Wallet\'s own', () => {
        assert.equal(isWalletDetected({ walletGlobals: [{ isBraveWallet: false }] }), true);
        assert.equal(isWalletDetected({ walletGlobals: [{ isBraveWallet: true }] }), false);
        assert.equal(isWalletDetected({ walletGlobals: [{ isBraveWallet: true }, { isBraveWallet: false }] }), true);
        assert.equal(isWalletDetected({ rdns: ['', null], walletGlobals: [{ isBraveWallet: false }] }), true);
    });

    it('detects canvas noise and WebRTC mDNS host candidate masking', () => {
        assert.equal(isCanvasNoisy('data:a', 'data:a'), false);
        assert.equal(isCanvasNoisy('data:a', 'data:b'), true);
        assert.equal(isCanvasNoisy('', 'data:b'), null, 'a failed readback measures nothing');
        assert.equal(isCanvasNoisy('data:a', ''), null);

        assert.equal(isHostCandidateMasked([]), null);
        assert.equal(isHostCandidateMasked(['']), null);
        assert.equal(isHostCandidateMasked(['a1b2c3.local']), true);
        assert.equal(
            isHostCandidateMasked(['candidate:1 1 udp 2122260223 192.168.1.42 54321 typ host']),
            false,
        );
        assert.equal(
            isHostCandidateMasked(['candidate:1 1 udp 2122260223 abcdef.local 54321 typ host']),
            true,
        );
    });

    it('degrades cleanly in Node without a browser DOM', async () => {
        const result = await runCyberAtlasProbes();
        assert.ok(result.screen && result.hardware && result.privacy && result.craft);
        assert.equal(result.screen.refreshHz, null);
        assert.equal(result.craft.installedPwa, false);
        assert.equal(result.craft.reducedMotion, false);
        assert.deepEqual(result.craft.extensions, { categories: [], count: 0 });
        assert.equal(result.privacy.canvasRandomized, null, 'no canvas: unknown, not standard');
        assert.equal(result.privacy.webglMasked, null, 'no WebGL: unknown, not standard');
        assert.equal(result.privacy.cookiesEnabled, null, 'no cookieEnabled: unknown, not default');
        assert.equal(result.craft.devFonts, null, 'no font metrics: unknown, not system default');
        assert.equal(result.craft.designFonts, null);
        assert.equal(await probeCosmeticAdblock({ waitMs: 10, pollMs: 5 }), false);
    });

    it('polls a check until it holds, or gives up after the wait', async () => {
        let calls = 0;
        assert.equal(await pollUntil(() => (calls += 1) >= 3, { waitMs: 500, pollMs: 5 }), true);
        assert.equal(calls, 3, 'resolves on the first passing check');

        const startedAt = Date.now();
        assert.equal(await pollUntil(() => false, { waitMs: 40, pollMs: 10 }), false);
        assert.ok(Date.now() - startedAt >= 35, 'waits out the window');

        assert.equal(await pollUntil(() => { throw new Error('boom'); }, { waitMs: 15, pollMs: 5 }), false);
    });
});
