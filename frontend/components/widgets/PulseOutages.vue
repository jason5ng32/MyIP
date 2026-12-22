<template>
    <!-- Global internet disruptions, rendered between the Pulse latest-events
        feed and the live map: a common-services summary row
        (/api/service-status), then the event list (/api/cfradar?view=outages).
        Each part hides on its own failed fetch; the section hides only when
        both failed. A loaded feed with zero events shows the quiet line. -->
    <template v-if="feedShown || summaryShown">
        <Separator v-if="leadingSeparator" class="mt-7 mb-2" />
        <section>
            <h3 class="mb-3 text-sm font-semibold">
                {{ t('nav.pulse.outages.title') }}
            </h3>

            <div class="flex flex-col gap-3">
                <!-- Summary row: all fine or how many have issues — never which,
                    or out of how many. The whole row links to Service Status. -->
                <div v-if="summaryLoading" class="flex items-center gap-2.5 rounded-lg border bg-card px-3 py-2.5">
                    <div class="size-2 shrink-0 animate-pulse rounded-full bg-muted"></div>
                    <div class="h-4 w-52 animate-pulse rounded bg-muted"></div>
                </div>
                <RouterLink v-else-if="summary" v-slot="{ href, navigate }" :to="SERVICE_STATUS_PATH" custom>
                    <a :href="href"
                        class="flex items-center gap-2.5 rounded-lg border bg-card px-3 py-2.5 text-sm text-foreground no-underline transition-colors hover:bg-accent/50"
                        @click="onSummaryClick($event, navigate)">
                        <span class="size-2 shrink-0 rounded-full" :class="dotClass(summaryTone)"
                            aria-hidden="true"></span>
                        <span class="min-w-0 flex-1 truncate">{{ summaryLine }}</span>
                        <ChevronRight class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    </a>
                </RouterLink>

                <!-- Placeholder rows mirror a bulletin: kind badge + state, subject,
                    description. A failed fetch drops the list, so this can end
                    in a collapse rather than in content. -->
                <ul v-if="loading" class="m-0 list-none divide-y rounded-lg border bg-card p-0">
                    <li v-for="i in PLACEHOLDER_ROWS" :key="i" class="space-y-2 px-3 py-2.5">
                        <div class="flex items-center justify-between gap-2">
                            <div class="h-4 w-28 animate-pulse rounded bg-muted"></div>
                            <div class="h-3.5 w-16 shrink-0 animate-pulse rounded bg-muted"></div>
                        </div>
                        <div class="h-4 w-40 animate-pulse rounded bg-muted"></div>
                        <div class="h-3 w-full animate-pulse rounded bg-muted"></div>
                    </li>
                </ul>

                <p v-else-if="loaded && events.length === 0" class="py-4 text-center text-sm text-muted-foreground">
                    {{ t('nav.pulse.outages.quiet') }}
                </p>

                <ul v-else-if="loaded" class="m-0 list-none divide-y rounded-lg border bg-card p-0">
                    <li v-for="event in visibleEvents" :key="event.id" class="px-3 py-2.5">
                        <div class="flex items-center justify-between gap-2">
                            <Badge variant="outline"
                                class="px-1.5 py-0 text-[11px] font-semibold uppercase tracking-wide"
                                :class="KIND_BADGE[kindOf(event)]">
                                {{ t('nav.pulse.outages.' + kindOf(event)) }}
                            </Badge>
                            <span v-if="!event.endDate"
                                class="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-warning">
                                <span class="relative flex size-1.5">
                                    <span
                                        class="absolute inline-flex size-full animate-ping rounded-full bg-warning opacity-60"></span>
                                    <span class="relative inline-flex size-1.5 rounded-full bg-warning"></span>
                                </span>
                                {{ t('nav.pulse.outages.ongoing') }}
                            </span>
                            <span v-else
                                class="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-success">
                                <CircleCheck class="size-3.5" />
                                {{ t('nav.pulse.outages.ended') }}
                            </span>
                        </div>
                        <!-- Subject: who is affected. -->
                        <div class="mt-1.5 flex items-center gap-1.5 text-sm font-medium">
                            <Icon v-if="event.locations.length > 0" :icon="flagIcon(event.locations[0])"
                                class="size-4 shrink-0 rounded-full" />
                            <Network v-else-if="event.asns.length > 0"
                                class="size-4 shrink-0 text-muted-foreground" />
                            <Cloud v-else-if="event.origins?.length > 0"
                                class="size-4 shrink-0 text-muted-foreground" />
                            <Icon v-else icon="circle-flags:earth" class="size-4 shrink-0 rounded-full" />
                            <span class="truncate">{{ subjectName(event) }}</span>
                        </div>
                        <!-- Radar's editorial context, original (English) text; a
                            hijack's own localized sentence in the same slot. -->
                        <p v-if="event.description"
                            class="m-0 mt-1 wrap-break-word text-xs leading-relaxed text-muted-foreground">
                            {{ event.description }}
                        </p>
                        <PulseHijackStory v-else-if="event.kind === 'hijack'" :event="event" />
                        <!-- Cause / level; hidden when the event carries neither. -->
                        <div v-if="metaLine(event)" class="mt-1 wrap-break-word text-xs text-muted-foreground">
                            {{ metaLine(event) }}
                        </div>
                        <!-- Closing line: everything time-related, same slot for
                            every kind — start age, plus duration once ended. -->
                        <div class="mt-0.5 text-xs tabular-nums text-muted-foreground">
                            {{ timeLine(event) }}
                        </div>
                    </li>
                </ul>
            </div>
            <!-- Burst escape hatch: the collapsed view holds LIST_TOP entries
                (ongoing events always included); one click reveals the full
                backend feed (capped at 30 upstream). -->
            <Button v-if="loaded && !expanded && events.length > visibleEvents.length" variant="ghost" size="sm"
                class="mt-1 w-full cursor-pointer text-xs text-muted-foreground" @click="expanded = true">
                {{ t('nav.pulse.outages.loadMore') }}
            </Button>
        </section>
    </template>
</template>

<script>
// Module-level caches shared across mounts: the Sheet unmounts its content on
// close, so a plain onMounted fetch would refire on every open. `loaded`
// records that some fetch succeeded — an empty-but-loaded feed shows the
// quiet line, while a never-loaded one keeps the list hidden.
const cachedEvents = { value: [], at: 0, loaded: false };
const cachedSummary = { value: null, at: 0, loaded: false };
</script>

<script setup>
// Global internet disruptions section for the Pulse Sheet. The event list
// comes from our backend (/api/cfradar?view=outages, edge-cached), which
// merges Cloudflare Radar's verified outages, traffic anomalies and notable
// BGP hijacks; the summary row reduces /api/service-status through
// utils/features/service-status-summary.js. Cause/level vocabularies are
// translated for the values Radar is known to emit; anything new falls back
// to a Title Case rendering of the raw token. Radar's free-text description
// stays in its original English by design; a hijack row gets a localized
// sentence of its own (PulseHijackStory.vue).
import { ref, computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { RouterLink } from 'vue-router';
import { useMainStore } from '@/store';
import { trackEvent } from '@/utils/analytics';
import { fetchWithTimeout } from '@/utils/fetch-with-timeout.js';
import { useServiceStatusOverview } from '@/composables/use-service-status-overview.js';
import { isPlainClick } from '@/utils/nav-target.js';
import { summarizeServiceStatus } from '@/utils/features/service-status-summary.js';
import { asLabel } from '@/utils/features/pulse-hijack.js';
import getCountryName from '@/utils/country-name.js';
import { relativeTimeSince, formatDuration } from '@/utils/time-utils.js';
import { useStatusTone } from '@/composables/use-status-tone.js';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import PulseHijackStory from '@/components/widgets/PulseHijackStory.vue';
import { Icon } from '@iconify/vue';
import { ChevronRight, CircleCheck, Cloud, Network } from '@lucide/vue';

const { t, locale } = useI18n();
const store = useMainStore();
const { dotClass } = useStatusTone();

// The leading separator belongs to the sections above — the parent drops it
// when this renders first in the panel.
defineProps({
    leadingSeparator: { type: Boolean, default: true },
});

// Radar cause/level values with a translation; see locales `nav.pulse.outages`.
const KNOWN_CAUSES = new Set([
    'GOVERNMENT_DIRECTED', 'POWER_OUTAGE', 'CABLE_CUT', 'TECHNICAL_PROBLEM',
    'MECHANICAL', 'UNKNOWN', 'WEATHER', 'FIRE', 'CYBERATTACK', 'NATURAL_DISASTER',
    'MAINTENANCE', 'MILITARY_ACTION',
]);
const KNOWN_LEVELS = new Set(['NATIONWIDE', 'REGIONAL', 'NETWORK', 'PLATFORM']);

// Badge tone per event kind; an unknown kind renders as an anomaly.
const KIND_BADGE = {
    outage: 'border-destructive/60 text-destructive',
    hijack: 'border-warning/60 text-warning',
    anomaly: 'border-primary/60 text-primary',
};
const kindOf = (event) => (KIND_BADGE[event.kind] ? event.kind : 'anomaly');

const SERVICE_STATUS_PATH = '/tools/servicestatus';
const LIST_TOP = 8;
const CACHE_TTL_MS = 10 * 60 * 1000;
const SUMMARY_TTL_MS = 5 * 60 * 1000;
const PLACEHOLDER_ROWS = 3;

const events = ref(cachedEvents.value);
const loaded = ref(cachedEvents.loaded);
const expanded = ref(false);
// Only the very first fetch of the session shows placeholders; a warm module
// cache renders the real data on the first frame.
const loading = ref(!cachedEvents.loaded);

const summary = ref(cachedSummary.value);
const summaryLoading = ref(!cachedSummary.loaded);

const feedShown = computed(() => loaded.value || loading.value);
const summaryShown = computed(() => summaryLoading.value || Boolean(summary.value));

// Plural form picked by the count, the count itself locale-formatted.
const countOf = (key, value) => t(key, { n: value.toLocaleString(locale.value) }, value);

const summaryTone = computed(() => (summary.value?.issues ? 'ok-slow' : 'ok-fast'));
const summaryLine = computed(() => (summary.value?.issues
    ? countOf('nav.pulse.outages.servicesIssues', summary.value.issues)
    : t('nav.pulse.outages.servicesOk')));

// The backend delivers the display order: ongoing events first, ended ones
// after, newest-first inside each group. The collapsed view is therefore a
// plain prefix slice — widened past LIST_TOP only when the ongoing block
// alone exceeds it (every ongoing event is guaranteed a slot; a multi-day
// nationwide outage must not be pushed out by a burst of newer anomalies).
// "Load more" reveals the whole feed.
const visibleEvents = computed(() => {
    if (expanded.value) return events.value;
    const ongoingCount = events.value.filter((e) => !e.endDate).length;
    return events.value.slice(0, Math.max(LIST_TOP, ongoingCount));
});

const loadEvents = async () => {
    if (cachedEvents.loaded && Date.now() - cachedEvents.at < CACHE_TTL_MS) {
        events.value = cachedEvents.value;
        loaded.value = true;
        return;
    }
    try {
        const res = await fetchWithTimeout('/api/cfradar?view=outages', { timeoutMs: 10000 });
        if (!res.ok) return;
        const data = await res.json();
        cachedEvents.value = Array.isArray(data.events) ? data.events : [];
        cachedEvents.at = Date.now();
        cachedEvents.loaded = true;
        events.value = cachedEvents.value;
        loaded.value = true;
    } catch {
        /* silent — the list simply doesn't render */
    } finally {
        loading.value = false;
    }
};

const readOverview = useServiceStatusOverview();
const loadSummary = async () => {
    if (cachedSummary.loaded && Date.now() - cachedSummary.at < SUMMARY_TTL_MS) return;
    try {
        const next = summarizeServiceStatus(await readOverview());
        cachedSummary.value = next;
        cachedSummary.at = Date.now();
        cachedSummary.loaded = true;
        summary.value = next;
    } catch {
        /* silent — the row simply doesn't render */
    } finally {
        summaryLoading.value = false;
    }
};

onMounted(() => {
    loadEvents();
    loadSummary();
});

// Plain clicks route in-app and close the Sheet (App.vue only closes it on a
// path change); modified clicks stay the browser's.
const onSummaryClick = (event, navigate) => {
    trackEvent('Nav', 'PulseClick', 'ServiceStatus');
    if (!isPlainClick(event)) return;
    navigate(event);
    store.setOpenSheet(null);
};

// SNAKE_CASE token → Title Case phrase ("GOVERNMENT_DIRECTED" →
// "Government Directed") — the open-vocabulary fallback for values that
// don't have a translation yet.
const titleCase = (token) => (token || '')
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

const causeLabel = (cause) =>
    (KNOWN_CAUSES.has(cause) ? t(`nav.pulse.outages.cause.${cause}`) : titleCase(cause));
const levelLabel = (level) =>
    (KNOWN_LEVELS.has(level) ? t(`nav.pulse.outages.level.${level}`) : titleCase(level));

const flagIcon = (code) =>
    `circle-flags:${/^[A-Za-z]{2}$/.test(code) ? code.toLowerCase() : 'xx'}`;

// Subject line: the localized country name first — with several, the first
// one (the flag's) and the total count ("12 countries, including
// Afghanistan") — ASN entities second ("AS136442: OCEANWAVE-AS-AP"), cloud
// origins third ("Google Cloud europe-west2"), and the scope text as a last
// resort (an event with no subject still carries its story in the
// description paragraph; the backend drops those with neither).
const subjectName = (event) => {
    if (event.locations.length > 0) {
        const [code] = event.locations;
        const first = getCountryName(code, locale.value) || code.toUpperCase();
        const total = event.locations.length;
        return total > 1
            ? t('nav.pulse.outages.multiCountry', { first, total: total.toLocaleString(locale.value) })
            : first;
    }
    if (event.asns.length > 0) {
        return event.asns
            .map(asLabel)
            .join(', ');
    }
    if (event.origins?.length > 0) {
        return event.origins.map((o) => o.name || o.id).join(', ');
    }
    return event.scope || '—';
};

// "Power Outage · Nationwide" — the what; times live in timeLine below.
const metaLine = (event) => [
    event.cause ? causeLabel(event.cause) : null,
    event.level ? levelLabel(event.level) : null,
].filter(Boolean).join(' · ');

// "Started 3 hr. ago · Lasted 5h" — every time-related fact in one closing
// line; both halves come from the shared utils/time-utils.js helpers.
const timeLine = (event) => {
    const duration = event.endDate
        ? formatDuration(Date.parse(event.endDate) - Date.parse(event.startDate), locale.value)
        : '';
    return [
        t('nav.pulse.outages.started', { time: relativeTimeSince(event.startDate, locale.value) }),
        duration ? t('nav.pulse.outages.lasted', { duration }) : null,
    ].filter(Boolean).join(' · ');
};
</script>
