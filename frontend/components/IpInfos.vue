<template>
  <!-- IP Infos -->
  <section class="ip-data-section mb-10 mt-2">
    <header class="mb-2 flex flex-col items-start justify-between gap-4">
      <h2 id="IPInfo"
        class="m-0 flex min-w-0 flex-1 items-center gap-2 text-xl md:text-3xl font-semibold tracking-tight leading-tight">
        🔦 {{ t('ipInfos.Title') }}
      </h2>
      <div class="text-base text-muted-foreground">
        <!-- Notes, then the data-source sentence after one space. -->
        <p v-if="!isSimpleMode">{{ t('ipInfos.Notes') }} <IpSourceBlock :source-id="answeringSource" /></p>
      </div>
    </header>

    <!-- Card grid: 1 col on mobile, always 2 cols on PC (md+). Card counts
        (2 / 4 / 6) are all even, so the last row always fills. -->
    <div class="grid gap-4 items-stretch grid-cols-1 md:grid-cols-2">
      <div v-for="(card, index) in ipDataCards.slice(0, ipCardsToShow)" :key="card.id" :ref="card.id"
        :id="'IPInfoCard-' + (index + 1)" class="flex"
        :class="{ 'opacity-60': !card.ip || card.ip === t('ipInfos.IPv4Error') || card.ip === t('ipInfos.IPv6Error') }">
        <IPCard class="w-full" :card="card" :index="index" :isDarkMode="isDarkMode" :isMobile="isMobile"
          :extendedSource="extendedSource" :configs="configs" :asnInfos="asnInfos" :asnHistoryInfos="asnHistoryInfos"
          :asnConnectivityInfos="asnConnectivityInfos" @refresh-card="refreshCard" />
      </div>
    </div>

    <!-- Section banner slot — renders nothing unless a data file for this
        section exists (see InfoBanner.vue). -->
    <InfoBanner section="ipinfo" :settled="cardsHaveSettled" />
  </section>
</template>


<script setup>
import { ref, computed, onMounted, reactive, watch } from 'vue';
import { useMainStore } from '@/store';
import { useI18n } from 'vue-i18n';
import { trackEvent } from '@/utils/analytics';
import { isUsablePublicIP } from '@/utils/ip/valid-ip.js';
import { toApiTag } from '@/utils/locale-registry.js';
import { transformDataFromIPapi, ADVANCED_CARD_FIELDS } from '@/utils/ip/transform-ip-data.js';
import { getIPFromIPIP, getIPFromCloudflare_V4, getIPFromCloudflare_V6, getIPFromIPChecking64, getIPFromIPChecking4, getIPFromIPChecking6 } from '@/utils/getips';
import { isUpstreamSite } from '@/utils/upstream-site.js';
import { emitAppEvent, waitForAppEvent } from '@/utils/app-events';
import { useAppCommand } from '@/composables/use-app-command.js';
import { useAsnInfo } from '@/composables/use-asn-info.js';
import { authenticatedFetch, fetchErrorLabel, logSourceFetchFailure } from '@/utils/authenticated-fetch';
import IPCard from './ip-infos/IPCard.vue';
import IpSourceBlock from './ip-infos/IpSourceBlock.vue';
import InfoBanner from './widgets/InfoBanner.vue';


const { t } = useI18n();

// Store
const store = useMainStore();
const isDarkMode = computed(() => store.isDarkMode);
const isMobile = computed(() => store.isMobile);
const configs = computed(() => store.configs);
const userPreferences = computed(() => store.userPreferences);
// URL overrides win here (store.effectivePreferences): the source and the card count.
const effectivePreferences = computed(() => store.effectivePreferences);
const lang = computed(() => store.lang);
const isSimpleMode = computed(() => userPreferences.value.simpleMode);

// Default card data
const createDefaultCard = () => ({
  ip: "",
  country_name: "",
  region: "",
  city: "",
  timezone: "",
  latitude: "",
  longitude: "",
  isp: "",
  asn: "",
  asnlink: "",
  mapUrl: "",
  mapUrl_dark: "",
  // Id of the geo source that answered (data/ip-databases.js).
  geoSourceId: undefined,
  // Nothing more will land on this card: geo data arrived, failed or was skipped.
  settled: false,
  // Extended fields, cleared so a refresh or source switch drops them.
  ...Object.fromEntries(ADVANCED_CARD_FIELDS.map((field) => [field, undefined])),
});

// IP data cards
// Order: v4, v6, CF-v4, CF-v6, CN, v64
// First 2 / 4 / 6 slice is meaningful at every count the user can pick.
const ipDataCards = reactive([
  {
    ...createDefaultCard(),
    id: "ipchecking_v4",
    source: "IPCheck.ing IPv4",
  },
  {
    ...createDefaultCard(),
    id: "ipchecking_v6",
    source: "IPCheck.ing IPv6",
  },
  {
    ...createDefaultCard(),
    id: "cloudflare_v4",
    source: "Cloudflare IPv4",
  },
  {
    ...createDefaultCard(),
    id: "cloudflare_v6",
    source: "Cloudflare IPv6",
  },
  {
    ...createDefaultCard(),
    id: "cnsource",
    source: "CN Source",
  },
  {
    ...createDefaultCard(),
    id: "ipchecking_v64",
    source: "IPCheck.ing IPv6/4",
  },
]);

// ASN information (Radar summary) session cache, with a default entry.
const { asnInfos } = useAsnInfo({
  "AS888888": {
    "asnName": "Google", "asnOrgName": "GOGL-ARIN", "estimatedUsers": "888888", "IPv4_Pct": "95.35", "IPv6_Pct": "4.65", "HTTP_Pct": "3.16", "HTTPS_Pct": "96.84", "Desktop_Pct": "58.88", "Mobile_Pct": "41.12", "Bot_Pct": "98.46", "Human_Pct": "1.54"
  }
});

// ASN routing history (RIPEstat), keyed by BGP-floor prefix (/24 v4, /48 v6).
// Session cache — wipes on reload.
const asnHistoryInfos = ref({});

// ASN upstream connectivity graph, keyed by numeric ASN string. Session cache.
const asnConnectivityInfos = ref({});

// Other data
const ipCardsToShow = ref(effectivePreferences.value.ipCardsToShow);
const IPArray = ref([]);
const ipGeoSource = ref(effectivePreferences.value.ipGeoSource);
const usingSource = ref(effectivePreferences.value.ipGeoSource);
// The selected source fills the `extended` block (IPCard's skeleton reserves its rows).
const extendedSource = computed(() => store.ipDBs.find((db) => db.id === ipGeoSource.value)?.extended === true);
// The source named beside the notes: the one that answered a card (a fallback
// may have landed elsewhere), else the effective choice.
const answeringSource = computed(() =>
  ipDataCards.find((card) => card.geoSourceId != null)?.geoSourceId ?? effectivePreferences.value.ipGeoSource);
const fetchStatus = reactive([]);
// Timing gate for the sponsor slot: flips once every visible card settled.
const cardsHaveSettled = ref(false);

// Middleware
// Both keyed by source id + IP: an answer is reused only for the source that gave it.
let pendingIPDetailsRequests = new Map();
let ipDataCache = new Map();
const detailsKey = (sourceID, ip) => `${sourceID}|${ip}`;

// Each card is an independent pipeline: resolveIP paints the IP the moment it
// resolves, then loadCardDetails fills in its geo data. fetchIP chains the two
// for one card; checkAllIPs and refreshCard both drive cards through fetchIP, so
// a slow or failing source only ever delays its own card — never the others.

// Settle a card's fetch status — drives the global IPInfo loading indicator.
const markFetched = (cardID) => {
  ipDataCards[cardID].settled = true;
  fetchStatus[cardID] = { [cardID]: true };
  trackFetchStatus(fetchStatus);
};

// Stable source slugs by card ID, used in the ip-source:exhausted domain
// event (function names would be mangled by minification). Order matches the
// ipSources table in checkAllIPs.
const CARD_SOURCE_SLUGS = [
  'ipchecking-v4',
  'ipchecking-v6',
  'cloudflare-v4',
  'cloudflare-v6',
  'ipip',
  'ipchecking-64',
];

// Phase 1 — resolve one card's IP and render it immediately.
const resolveIP = async (cardID, getFromSource) => {
  let ip = null;
  let source = null;
  try {
    ({ ip, source } = await getFromSource(isUpstreamSite()));
  } catch (error) {
    // getips helpers shouldn't throw, but one must not sink the parallel batch.
    console.error('Error resolving IP for card ' + cardID + ':', error);
  }
  if (ip !== null) {
    ipDataCards[cardID].ip = ip;
    ipDataCards[cardID].source = source;
    // Record the IP now for the Globalping picker; country back-filled later.
    IPArray.value = [...IPArray.value, { ip, country: '' }];
  } else {
    // v6 cards: ipchecking_v6 (1), cloudflare_v6 (3).
    const isV6Card = cardID === 1 || cardID === 3;
    ipDataCards[cardID].ip = isV6Card
      ? t('ipInfos.IPv6Error')
      : t('ipInfos.IPv4Error');
    // Domain event: this source AND all its internal fallbacks failed to
    // produce an IP. Emitted unconditionally (bus semantics); subscribers
    // decide what matters — sentry-init.js gates exhaustion on evidence the
    // visitor's network works for that IP version (some card resolved one).
    emitAppEvent('ip-source:exhausted', {
      source: CARD_SOURCE_SLUGS[cardID] ?? `card-${cardID}`,
      ipVersion: isV6Card ? 'v6' : 'v4',
    });
    markFetched(cardID); // no IP → no detail phase
  }
  return { cardID, ip };
};

// Phase 2 — geo details for a resolved IP. finally-settles so a fully-failed
// card still clears the loading indicator.
const loadCardDetails = async (cardID, ip) => {
  try {
    await fetchIPDetails(cardID, ip);
    const card = ipDataCards[cardID];
    if (card.country_code) {
      // Full detail entry for the Globalping picker.
      IPArray.value = [...IPArray.value, {
        ip,
        country: card.country_code,
        location: [card.country_name, card.city].filter(Boolean).join(' · '),
        asn: card.asn || '',
        org: card.isp || '',
      }];
    }
  } catch {
    // fetchIPDetails already logged; swallow so it can't reject the batch.
  } finally {
    markFetched(cardID);
  }
};

// Single-card path (refresh button), and the per-card body of checkAllIPs.
const fetchIP = async (cardID, getFromSource) => {
  const { ip } = await resolveIP(cardID, getFromSource);
  if (ip === null) return; // resolveIP already settled the card
  if (isUsablePublicIP(ip)) {
    await loadCardDetails(cardID, ip);
  } else {
    // A source can hand back reserved space (DNS hijack, captive portal, LAN
    // echo). The address stays on the card — the visitor really did get it —
    // but the geo phase is skipped: /api/* rejects non-public IPs with 400.
    markFetched(cardID);
  }
};

// Report data fetch status, and send to store
const trackFetchStatus = (status) => {
  let allHasFetched = true;
  for (let i = 0; i < ipCardsToShow.value; i++) {
    if (status[i] === undefined) {
      allHasFetched = false;
    } else {
      allHasFetched = allHasFetched && status[i][i];
    }
  }
  if (allHasFetched) {
    cardsHaveSettled.value = true;
    store.setLoadingStatus('IPInfo', true);
    // Domain event: full snapshot of the visible cards, re-emitted whenever a
    // card settles after this point (single-card refresh included). The report
    // collector normalizes it (drops cards whose ip slot holds an error label).
    emitAppEvent('ipinfo:finished', {
      cards: ipDataCards.slice(0, ipCardsToShow.value).map((card) => ({
        id: card.id, // fixed per card; `source` names the provider that answered
        source: card.source,
        ip: card.ip,
        country_code: card.country_code,
        region: card.region,
        city: card.city,
        timezone: card.timezone,
        asn: card.asn,
        isp: card.isp,
        // Extended fields (locale-free codes; absent when the source gives
        // none or the card is gated).
        anonymityCode: card.anonymityCode,
        ipTypeCode: card.ipTypeCode,
        isNativeIP: card.isNativeIP,
        qualityScore: card.qualityScore,
        anonymityProtocol: card.anonymityProtocol,
        anonymityProvider: card.anonymityProvider,
        abuseLevel: card.abuseLevel,
        frictionScenarios: card.frictionScenarios,
        geoSourceId: card.geoSourceId, // the source that answered
      })),
    });
  }
};

// Drive every card through its own resolve→detail pipeline, all in parallel.
// allSettled so one card can't sink the batch (fetchIP already swallows per-card
// errors — this is belt-and-suspenders). Cards paint independently as they land.
const checkAllIPs = async () => {
  // A whole-grid pass means no card is settled: clear the completion flags so
  // ipinfo:finished (and the ipinfo:refresh command riding on it) waits for
  // every card to land again, instead of re-firing on the first one.
  fetchStatus.splice(0);
  // Reset each card as refreshCard does, so a new IP never keeps the last
  // one's fields; an unchanged IP refills from ipDataCache.
  ipDataCards.slice(0, ipCardsToShow.value).forEach(clearCardData);
  const ipSources = [
    [0, getIPFromIPChecking4],
    [1, getIPFromIPChecking6],
    [2, getIPFromCloudflare_V4],
    [3, getIPFromCloudflare_V6],
    [4, getIPFromIPIP],
    [5, getIPFromIPChecking64],
  ].slice(0, ipCardsToShow.value);

  await Promise.allSettled(
    ipSources.map(([cardID, getFromSource]) => fetchIP(cardID, getFromSource))
  );
};

// Get IP details from IP address
const fetchIPDetails = async (cardIndex, ip, sourceID = null) => {
  sourceID = sourceID || ipGeoSource.value;
  const card = ipDataCards[cardIndex];
  card.ip = ip;
  const setLang = toApiTag(lang.value);

  const requestKey = detailsKey(sourceID, ip);

  // Check if the IP data is already in the cache
  if (ipDataCache.has(requestKey)) {
    const cachedData = ipDataCache.get(requestKey);
    Object.assign(card, cachedData);
    return;
  }

  // Check if there is a query in progress, if so, wait for it and take its answer
  if (pendingIPDetailsRequests.has(requestKey)) {
    const cachedData = await pendingIPDetailsRequests.get(requestKey);
    if (cachedData) {
      Object.assign(card, cachedData);
    }
    return;
  }

  const fetchPromise = (async () => {
    const sources = store.ipDBs.filter(source => source.enabled);

    // The requested source may be absent from the enabled list (config flag
    // off, or configs not loaded yet); findIndex yields -1 — start from 0.
    let currentSourceIndex = sourceID !== null ? sources.findIndex(source => source.id === sourceID) : 0;
    if (currentSourceIndex === -1) currentSourceIndex = 0;
    let attempts = 0;

    while (attempts < sources.length) {
      const source = sources[currentSourceIndex];
      try {
        const url = store.getDbUrl(source.id, ip, setLang);
        const response = await authenticatedFetch(url);
        const cardData = { ...transformDataFromIPapi(response, t, lang.value), geoSourceId: source.id };

        if (cardData) {
          // Fallback landed off the requested source: toast once (parallel
          // cards dedupe via usingSource), drift the runtime refs, but never
          // rewrite the user's stored preference.
          if (source.id !== sourceID && usingSource.value !== source.id) {
            const from = store.ipDBs.find(db => db.id === sourceID)?.text || `#${sourceID}`;
            store.setAlert(true, 'text-warning',
              t('alert.IpGeoSourceFallbackMessage', { from, to: source.text }),
              t('alert.IpGeoSourceFallbackTitle'), 5000);
          }
          ipGeoSource.value = source.id;
          usingSource.value = source.id;
          Object.assign(card, cardData);
          ipDataCache.set(detailsKey(source.id, ip), cardData);
          return cardData;
        }
      } catch (error) {
        logSourceFetchFailure(`Error fetching IP details from source ${source.id} (${fetchErrorLabel(error)}):`, error);
        currentSourceIndex = (currentSourceIndex + 1) % sources.length;
        attempts++;
      }
    }

    throw new Error("All sources failed to fetch IP details for IP: " + ip);
  })();

  // Store this Promise in pendingIPDetailsRequests to avoid duplicate queries
  pendingIPDetailsRequests.set(requestKey, fetchPromise);

  try {
    await fetchPromise;
  } catch (error) {
    console.error(error);
    throw error;
  } finally {
    // After completion, remove from pendingIPDetailsRequests
    pendingIPDetailsRequests.delete(requestKey);
  }
};

// Re-fetch geo details for every card when the user picks a new IP database.
// Each card queries independently in parallel — no probe — so a slow or failing
// card never blocks the rest.
const selectIPGeoSource = async () => {
  // Clear stale detail fields, keep IP + map. A card whose IP is not public is
  // not queried below, so it stays settled.
  ipDataCards.forEach((card) => {
    const { ip, mapUrl, mapUrl_dark } = card;
    const settled = card.settled && !isUsablePublicIP(ip);
    Object.assign(card, createDefaultCard(), { ip, mapUrl, mapUrl_dark, settled });
  });
  ipDataCache.clear();

  // Query every card that holds a publicly routable IP against the chosen
  // source, in parallel — a card's ip slot can hold an error label or an
  // address from reserved space, neither of which the geo routes accept.
  // chosenSource is captured once so an in-flight fetchIPDetails mutating
  // ipGeoSource.value can't shift the source mid-batch.
  const chosenSource = ipGeoSource.value;
  await Promise.allSettled(
    ipDataCards
      .map((card, index) => ({ card, index }))
      .filter(({ card }) => isUsablePublicIP(card.ip))
      .map(({ card, index }) => fetchIPDetails(index, card.ip, chosenSource)
        .finally(() => { card.settled = true; }))
  );
};

// Refresh a card
const refreshCard = (card, index) => {
  clearCardData(card);
  switch (index) {
    case 0:
      fetchIP(0, getIPFromIPChecking4);
      break;
    case 1:
      fetchIP(1, getIPFromIPChecking6);
      break;
    case 2:
      fetchIP(2, getIPFromCloudflare_V4);
      break;
    case 3:
      fetchIP(3, getIPFromCloudflare_V6);
      break;
    case 4:
      fetchIP(4, getIPFromIPIP);
      break;
    case 5:
      fetchIP(5, getIPFromIPChecking64);
      break;
    default:
      console.error("Undefind Source:");
  }
  trackEvent('IPCheck', 'RefreshClick', 'IPInfos');
};

// Clear card data
const clearCardData = (card) => {
  Object.assign(card, createDefaultCard());
};

// The effective source: an edit that drops a ?ipdb= override refetches, a synced change under it doesn't.
watch(() => effectivePreferences.value.ipGeoSource, (newVal) => {
  ipGeoSource.value = newVal;
  if (newVal !== usingSource.value) {
    selectIPGeoSource();
  }
});


watch(IPArray, () => {
  store.updateAllIPs(IPArray.value);
});

// Command owner: refresh one card ({ index }) or the whole grid. Resolves
// with the next ipinfo:finished snapshot — the grid re-emits it whenever a
// card settles, single-card refreshes included.
useAppCommand('ipinfo:refresh', ({ index } = {}) => {
  const finished = waitForAppEvent('ipinfo:finished');
  if (Number.isInteger(index) && ipDataCards[index]) {
    refreshCard(ipDataCards[index], index);
  } else {
    checkAllIPs();
  }
  return finished;
});

onMounted(() => {
  store.setMountingStatus('IPInfo', true);
});

</script>

<style scoped></style>