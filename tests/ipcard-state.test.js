// Exercise homepage IP card loading / settled / error states across IpInfos.vue and IPCard.vue without a DOM.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { computed, reactive, ref, watch } from 'vue';
import { parse } from 'vue/compiler-sfc';
import { isValidIP, isUsablePublicIP } from '../common/valid-ip.js';
import { toApiTag } from '../common/locale-registry.js';
import { createInitialIpDBs, buildDbUrl } from '../frontend/data/ip-databases.js';
import { transformDataFromIPapi, ADVANCED_CARD_FIELDS } from '../frontend/utils/ip/transform-ip-data.js';
import { modifyJsonForIpApiCom } from '../api/ipapi-com.js';

const stripImports = (sfcPath) => {
    const source = readFileSync(new URL(sfcPath, import.meta.url), 'utf8');
    return parse(source).descriptor.scriptSetup.content.replace(/^import[\s\S]*?;$/gm, '');
};

const ipCardScript = stripImports('../frontend/components/ip-infos/IPCard.vue');
const ipInfosScript = stripImports('../frontend/components/IpInfos.vue');

const deferred = () => {
    let resolve;
    let reject;
    const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
    return { promise, resolve, reject };
};

const flush = () => new Promise((resolve) => setImmediate(resolve));

const mountCard = (card) => {
    const props = reactive({ card, index: 0, isDarkMode: false, isMobile: false, extendedSource: false, configs: {}, asnInfos: {} });
    const bindings = {
        computed, isValidIP,
        HERO_TIERS: [],
        useI18n: () => ({ t: (key) => key }),
        createMaskGate: () => () => '',
        defineProps: () => props,
        defineEmits: () => () => {},
    };
    const setup = new Function(...Object.keys(bindings), `${ipCardScript}\nreturn { hasData, isErrorState };`);
    return setup(...Object.values(bindings));
};

const mountIpInfos = ({ fetchGeo, ipGeoSource = 3, ipCardsToShow = 2, probes = {} } = {}) => {
    const events = [];
    const alerts = [];
    const ipDBs = createInitialIpDBs();
    const store = reactive({
        isDarkMode: false,
        isMobile: false,
        configs: {},
        lang: 'en',
        userPreferences: { simpleMode: false, ipCardsToShow, ipGeoSource },
        effectivePreferences: { ipCardsToShow, ipGeoSource },
        ipDBs,
        getDbUrl: (id, ip, lang) => buildDbUrl(ipDBs.find((d) => d.id === id), ip, lang),
        setLoadingStatus: () => {},
        setMountingStatus: () => {},
        setAlert: (...args) => alerts.push(args),
        updateAllIPs: () => {},
    });
    const noopProbe = async () => ({ ip: null, source: 'test' });
    const bindings = {
        ref, computed, reactive, watch,
        onMounted: () => {},
        useMainStore: () => store,
        useI18n: () => ({ t: (key) => key }),
        trackEvent: () => {},
        isUsablePublicIP,
        toApiTag,
        transformDataFromIPapi,
        ADVANCED_CARD_FIELDS,
        getIPFromIPChecking4: probes.v4 ?? noopProbe,
        getIPFromIPChecking6: probes.v6 ?? noopProbe,
        getIPFromCloudflare_V4: probes.cf4 ?? noopProbe,
        getIPFromCloudflare_V6: probes.cf6 ?? noopProbe,
        getIPFromIPIP: probes.ipip ?? noopProbe,
        getIPFromIPChecking64: probes.v64 ?? noopProbe,
        isUpstreamSite: () => false,
        emitAppEvent: (name, payload) => events.push({ name, payload }),
        waitForAppEvent: () => Promise.resolve(),
        useAppCommand: () => {},
        useAsnInfo: () => ({ asnInfos: ref({}) }),
        authenticatedFetch: fetchGeo ?? (async () => { throw new Error('offline'); }),
        fetchErrorLabel: () => 'network',
        logSourceFetchFailure: () => {},
    };
    const setup = new Function(
        ...Object.keys(bindings),
        `${ipInfosScript}\nreturn { ipDataCards, checkAllIPs, fetchIP, selectIPGeoSource, refreshCard };`,
    );
    const component = setup(...Object.values(bindings));
    return { ...component, store, events, alerts };
};

test('IPCard keeps the loading skeleton while geo lookup is in flight, then renders once settled', async () => {
    const geo = deferred();
    const infos = mountIpInfos({
        probes: { v4: async () => ({ ip: '1.1.1.1', source: 'Test v4' }) },
        fetchGeo: () => geo.promise,
    });
    const cardView = mountCard(infos.ipDataCards[0]);

    assert.equal(cardView.hasData.value, false);
    assert.equal(cardView.isErrorState.value, false);

    const run = infos.fetchIP(0, async () => ({ ip: '1.1.1.1', source: 'Test v4' }));
    await flush();
    // Phase 1 finished, Phase 2 still in flight: skeleton stays visible.
    assert.equal(infos.ipDataCards[0].ip, '1.1.1.1');
    assert.equal(cardView.hasData.value, false);

    geo.resolve({ ip: '1.1.1.1', country: 'AU', country_name: 'Australia', city: 'Sydney', org: 'Cloudflare', asn: 'AS13335' });
    await run;
    assert.equal(cardView.hasData.value, true);
    assert.equal(cardView.isErrorState.value, false);
});

test('IPCard shows the resolved address when a probe returns a non-public IP and geo lookup is skipped', async () => {
    let geoCalls = 0;
    const infos = mountIpInfos({
        fetchGeo: async () => { geoCalls += 1; return {}; },
    });
    const cardView = mountCard(infos.ipDataCards[0]);

    await infos.fetchIP(0, async () => ({ ip: '192.168.1.1', source: 'LAN' }));
    assert.equal(geoCalls, 0);
    assert.equal(infos.ipDataCards[0].ip, '192.168.1.1');
    assert.equal(cardView.isErrorState.value, false);
    assert.equal(cardView.hasData.value, true);
});

test('IPCard renders geo data when IP-API.com answers without an ASN', async () => {
    const ipApiAnswer = modifyJsonForIpApiCom({
        status: 'success',
        query: '203.0.113.10',
        country: 'Exampleland',
        countryCode: 'XE',
        regionName: 'North',
        city: 'Sampleton',
        lat: 12.5,
        lon: 34.25,
        isp: 'Example ISP',
        as: '',
    });
    const infos = mountIpInfos({
        ipGeoSource: 3,
        fetchGeo: async () => ipApiAnswer,
    });
    const cardView = mountCard(infos.ipDataCards[0]);

    await infos.fetchIP(0, async () => ({ ip: '1.1.1.1', source: 'Test v4' }));
    assert.equal(infos.ipDataCards[0].country_name, 'Exampleland');
    assert.equal(infos.ipDataCards[0].asn, '');
    assert.equal(cardView.isErrorState.value, false);
    assert.equal(cardView.hasData.value, true);
});

test('IPCard shows the resolved IP instead of an infinite skeleton when every geo source fails', async () => {
    const originalError = console.error;
    console.error = () => {};
    try {
        const infos = mountIpInfos({
            fetchGeo: async () => { throw new Error('upstream down'); },
        });
        const cardView = mountCard(infos.ipDataCards[0]);

        await infos.fetchIP(0, async () => ({ ip: '8.8.8.8', source: 'Test v4' }));
        assert.equal(infos.ipDataCards[0].ip, '8.8.8.8');
        assert.equal(cardView.isErrorState.value, false);
        assert.equal(cardView.hasData.value, true);
    } finally {
        console.error = originalError;
    }
});

test('IPCard shows the error state when IP resolution fails', async () => {
    const infos = mountIpInfos();
    const cardView = mountCard(infos.ipDataCards[0]);

    await infos.fetchIP(0, async () => ({ ip: null, source: 'Test v4' }));
    assert.equal(infos.ipDataCards[0].ip, 'ipInfos.IPv4Error');
    assert.equal(cardView.isErrorState.value, true);
    assert.equal(cardView.hasData.value, false);
});

test('switching geo source keeps non-public cards visible and settles public cards without ASN', async () => {
    const geo = deferred();
    let phase = 1;
    const infos = mountIpInfos({
        ipGeoSource: 0,
        fetchGeo: async () => (phase === 1
            ? { ip: '1.1.1.1', country: 'AU', country_name: 'Australia', org: 'Cloudflare', asn: 'AS13335' }
            : geo.promise),
    });
    const publicCard = mountCard(infos.ipDataCards[0]);
    const lanCard = mountCard(infos.ipDataCards[1]);

    await infos.fetchIP(0, async () => ({ ip: '1.1.1.1', source: 'Public' }));
    await infos.fetchIP(1, async () => ({ ip: '10.0.0.5', source: 'LAN' }));
    assert.equal(publicCard.hasData.value, true);
    assert.equal(lanCard.hasData.value, true);

    phase = 2;
    infos.store.effectivePreferences.ipGeoSource = 3;
    const switching = infos.selectIPGeoSource();
    await flush();
    // Public card returns to skeleton while fetching new DB; LAN card stays shown.
    assert.equal(publicCard.hasData.value, false);
    assert.equal(lanCard.hasData.value, true);

    geo.resolve(modifyJsonForIpApiCom({
        status: 'success', query: '1.1.1.1', country: 'Australia', countryCode: 'AU',
        regionName: 'NSW', city: 'Sydney', lat: -33.8, lon: 151.2, isp: 'Cloudflare', as: '',
    }));
    await switching;
    assert.equal(publicCard.hasData.value, true);
    assert.equal(lanCard.hasData.value, true);
});

test('refreshing a settled card returns to skeleton while loading and does not leak settled into ipinfo:finished', async () => {
    const probe = deferred();
    let call = 0;
    const infos = mountIpInfos({
        ipCardsToShow: 2,
        probes: {
            v4: () => (++call === 1 ? Promise.resolve({ ip: '192.168.1.1', source: 'LAN' }) : probe.promise),
            v6: async () => ({ ip: null, source: 'v6' }),
        },
    });
    const cardView = mountCard(infos.ipDataCards[0]);

    await infos.checkAllIPs();
    assert.equal(cardView.hasData.value, true);
    const finished = infos.events.filter((e) => e.name === 'ipinfo:finished');
    assert.equal(finished.length, 1);
    assert.equal('settled' in finished[0].payload.cards[0], false);

    infos.refreshCard(infos.ipDataCards[0], 0);
    assert.equal(cardView.hasData.value, false);

    probe.resolve({ ip: '192.168.1.2', source: 'LAN' });
    await flush();
    assert.equal(cardView.hasData.value, true);
});

test('shared pending and cached geo lookups without ASN settle every card', async () => {
    const geo = deferred();
    let geoCalls = 0;
    const infos = mountIpInfos({
        ipGeoSource: 3,
        fetchGeo: () => { geoCalls += 1; return geo.promise; },
    });
    const card0 = mountCard(infos.ipDataCards[0]);
    const card2 = mountCard(infos.ipDataCards[2]);

    const r0 = infos.fetchIP(0, async () => ({ ip: '1.1.1.1', source: 'A' }));
    const r2 = infos.fetchIP(2, async () => ({ ip: '1.1.1.1', source: 'B' }));
    await flush();
    assert.equal(geoCalls, 1);
    assert.equal(card0.hasData.value, false);
    assert.equal(card2.hasData.value, false);

    geo.resolve(modifyJsonForIpApiCom({
        status: 'success', query: '1.1.1.1', country: 'Australia', countryCode: 'AU',
        regionName: 'NSW', city: 'Sydney', lat: -33.8, lon: 151.2, isp: 'Cloudflare', as: '',
    }));
    await Promise.all([r0, r2]);
    assert.equal(card0.hasData.value, true);
    assert.equal(card2.hasData.value, true);

    // Subsequent card hits ipDataCache directly and still settles.
    const card4 = mountCard(infos.ipDataCards[4]);
    await infos.fetchIP(4, async () => ({ ip: '1.1.1.1', source: 'C' }));
    assert.equal(geoCalls, 1);
    assert.equal(card4.hasData.value, true);
});
