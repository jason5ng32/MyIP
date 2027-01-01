<template>
    <div class="dns-resolver-section my-4 space-y-4">
        <!-- Top note -->
        <p class="text-sm text-muted-foreground">{{ t('dnsresolver.Note') }}</p>

        <!-- Input area -->
        <div class="space-y-3">
            <Label for="queryURL">{{ t('dnsresolver.Note2') }}</Label>

            <!-- Record type + hostname as one connected control, run button
                 beside it. Stays on a single row at every width — no record
                 label runs past four characters. -->
            <ButtonGroup class="w-full">
                <ButtonGroup class="flex-1">
                    <Select :model-value="queryType" :disabled="dnsCheckStatus === 'running'"
                        @update:model-value="(v) => v && changeType(v)">
                        <!-- Floor the trigger at CNAME's width — five mono chars
                             plus padding, chevron and border — so switching
                             record type never jolts the row. -->
                        <SelectTrigger id="queryType"
                            class="w-auto min-w-[calc(5ch+2.875rem)] shrink-0 gap-1 font-mono shadow-xs"
                            :aria-label="t('dnsresolver.Record')">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem v-for="type in recordTypes" :key="type" :value="type" class="font-mono">
                                {{ type }}
                            </SelectItem>
                        </SelectContent>
                    </Select>
                    <Input type="text" id="queryURL" name="queryURL" data-1p-ignore data-lpignore="true"
                        data-page-focus class="font-mono"
                        autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"
                        :disabled="dnsCheckStatus === 'running'"
                        :placeholder="t('dnsresolver.Placeholder')" v-model="queryURL" @keyup.enter="onSubmit"
                        :aria-invalid="errorMsg !== ''" />
                </ButtonGroup>
                <ButtonGroup>
                    <Button variant="action" :disabled="dnsCheckStatus === 'running' || !queryURL" @click="onSubmit"
                        class="cursor-pointer" :aria-label="t('dnsresolver.Lookup')">
                        <Spinner v-if="dnsCheckStatus === 'running'" />
                        <template v-else>
                            <Play class="size-4 shrink-0" />
                        </template>
                    </Button>
                </ButtonGroup>
            </ButtonGroup>
            <p v-if="errorMsg" role="alert" class="text-sm text-destructive">{{ errorMsg }}</p>
        </div>

        <!-- Results: view switch, then answers grouped or the per-resolver table -->
        <div v-if="rawResults.length" class="space-y-3">
            <ToggleGroup :model-value="view" type="single" variant="outline" :spacing="2"
                class="w-full flex-wrap justify-start" :aria-label="t('dnsresolver.View.Label')"
                @update:model-value="(v) => v && (view = v)">
                <ToggleGroupItem value="answer" :class="tagClass">{{ t('dnsresolver.View.ByAnswer') }}</ToggleGroupItem>
                <ToggleGroupItem value="resolver" :class="tagClass">{{ t('dnsresolver.View.ByResolver') }}</ToggleGroupItem>
            </ToggleGroup>

            <!-- By answer: one block per distinct answer set, most resolvers first.
                 No TTL here: a TTL belongs to one resolver's cache, not to the answer. -->
            <div v-if="view === 'answer'" class="space-y-3">
                <section v-for="group in answerGroups" :key="group.key" class="rounded-lg border bg-card">
                    <div class="overflow-x-auto">
                        <table class="w-full text-sm">
                            <thead>
                                <tr class="border-b">
                                    <th scope="col" :class="thClass">{{ t('dnsresolver.Result') }}</th>
                                    <template v-if="isAddress">
                                        <th scope="col" :class="thClass">{{ t('dnsresolver.Column.Country') }}</th>
                                        <th scope="col" :class="thClass">{{ t('dnsresolver.Column.Asn') }}</th>
                                        <th scope="col" :class="thClass">{{ t('dnsresolver.Column.Org') }}</th>
                                    </template>
                                </tr>
                            </thead>
                            <tbody class="divide-y">
                                <tr v-for="record in group.records" :key="record.key">
                                    <td :class="[tdClass, 'font-mono']">{{ record.text }}</td>
                                    <DnsOwnerCells v-if="isAddress" :owner="record.owner" :cell-class="tdClass" />
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <!-- Footer: the resolvers giving this answer -->
                    <div class="flex flex-wrap items-center gap-1.5 border-t px-4 py-3">
                        <span class="mr-1 text-xs text-muted-foreground">
                            {{ t('dnsresolver.ResolvedBy', { count: group.rows.length }, group.rows.length) }}
                        </span>
                        <span v-for="row in group.rows" :key="row.id + '-' + row.type"
                            class="inline-flex max-w-full items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs">
                            <Icon :icon="'circle-flags:' + row.country.toLowerCase()" class="size-3.5 shrink-0"
                                :title="countryName(row.country)" />
                            <span class="truncate">{{ row.provider }}</span>
                            <span class="shrink-0 text-muted-foreground">{{ protocolLabel(row.type) }}</span>
                        </span>
                    </div>
                </section>

                <!-- Resolvers without an answer, each with its localized reason -->
                <section v-if="failedRows.length" class="rounded-lg border bg-card">
                    <p class="px-4 pt-3 text-sm font-medium text-muted-foreground">{{ t('dnsresolver.NoAnswer') }}</p>
                    <div class="overflow-x-auto">
                        <table class="w-full text-sm">
                            <thead>
                                <tr class="border-b">
                                    <th scope="col" :class="thClass">{{ t('dnsresolver.Provider') }}</th>
                                    <th scope="col" :class="thClass">{{ t('dnsresolver.Column.Reason') }}</th>
                                </tr>
                            </thead>
                            <tbody class="divide-y">
                                <tr v-for="row in failedRows" :key="row.id + '-' + row.type">
                                    <td :class="[tdClass, resolverCellClass]">
                                        <span class="flex items-center gap-2">
                                            <Icon :icon="'circle-flags:' + row.country.toLowerCase()"
                                                class="size-4 shrink-0" :title="countryName(row.country)" />
                                            {{ row.provider }}
                                            <span class="text-xs text-muted-foreground">{{ protocolLabel(row.type) }}</span>
                                        </span>
                                    </td>
                                    <td :class="[tdClass, 'text-muted-foreground']">
                                        <span class="inline-flex items-center gap-1.5">
                                            {{ row.failure.label }}
                                            <JnTooltip v-if="!isMobile" :text="row.failure.hint" side="top">
                                                <CircleQuestionMark class="size-3 shrink-0 cursor-help opacity-70" />
                                            </JnTooltip>
                                        </span>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </section>
            </div>

            <!-- By resolver: region filter (first-appearance order) as detached
                 pills, then one table; a resolver's records share its cells. -->
            <template v-else>
                <ToggleGroup :model-value="countryFilter" type="single" variant="outline" :spacing="2"
                    class="w-full flex-wrap justify-start"
                    @update:model-value="(v) => v && (countryFilter = v)">
                    <ToggleGroupItem value="all" :class="tagClass">
                        {{ t('dnsresolver.AllRegions') }}
                    </ToggleGroupItem>
                    <ToggleGroupItem v-for="country in resultCountries" :key="country" :value="country"
                        :class="tagClass" :aria-label="countryName(country)">
                        <Icon :icon="'circle-flags:' + country.toLowerCase()" class="size-3.5 shrink-0" />
                        <span class="truncate max-w-32">{{ countryName(country) }}</span>
                    </ToggleGroupItem>
                </ToggleGroup>

                <div class="overflow-x-auto rounded-lg border bg-card">
                    <table class="w-full text-sm">
                        <thead>
                            <tr class="border-b">
                                <th scope="col" :class="thClass">{{ t('dnsresolver.Provider') }}</th>
                                <th scope="col" :class="thClass">{{ t('dnsresolver.Result') }}</th>
                                <template v-if="isAddress">
                                    <th scope="col" :class="thClass">{{ t('dnsresolver.Column.Country') }}</th>
                                    <th scope="col" :class="thClass">{{ t('dnsresolver.Column.Asn') }}</th>
                                    <th scope="col" :class="thClass">{{ t('dnsresolver.Column.Org') }}</th>
                                    <th scope="col" :class="thClass">{{ t('dnsresolver.Column.Ttl') }}</th>
                                </template>
                            </tr>
                        </thead>
                        <!-- One tbody per resolver row: borders between resolvers only -->
                        <tbody v-for="entry in filteredResolverRows" :key="entry.key"
                            class="border-b last:border-b-0 transition-colors hover:bg-muted/50">
                            <tr v-if="entry.failed">
                                <td :class="[tdClass, resolverCellClass]">
                                    <span class="flex items-center gap-2">
                                        <Icon :icon="'circle-flags:' + entry.row.country.toLowerCase()"
                                            class="size-4 shrink-0" :title="countryName(entry.row.country)" />
                                        {{ entry.row.provider }}
                                        <span class="text-xs font-normal text-muted-foreground">{{ protocolLabel(entry.row.type) }}</span>
                                    </span>
                                </td>
                                <!-- Why there is no answer: localized label; on desktop a
                                     help icon explains it, raw code in brackets. -->
                                <td :colspan="answerColspan" :class="[tdClass, 'text-muted-foreground']">
                                    <span class="inline-flex items-center gap-1.5">
                                        {{ entry.failure.label }}
                                        <JnTooltip v-if="!isMobile" :text="entry.failure.hint" side="top">
                                            <CircleQuestionMark class="size-3 shrink-0 cursor-help opacity-70" />
                                        </JnTooltip>
                                    </span>
                                </td>
                            </tr>
                            <template v-else>
                                <tr v-for="(record, index) in entry.records" :key="record.key">
                                    <td v-if="index === 0" :rowspan="entry.records.length"
                                        :class="[tdClass, resolverCellClass]">
                                        <span class="flex items-center gap-2">
                                            <Icon :icon="'circle-flags:' + entry.row.country.toLowerCase()"
                                                class="size-4 shrink-0" :title="countryName(entry.row.country)" />
                                            {{ entry.row.provider }}
                                            <span class="text-xs font-normal text-muted-foreground">{{ protocolLabel(entry.row.type) }}</span>
                                        </span>
                                    </td>
                                    <td :class="[tdClass, 'font-mono']">{{ record.text }}</td>
                                    <DnsOwnerCells v-if="isAddress" :owner="record.owner" :cell-class="tdClass" />
                                    <td v-if="isAddress && index === 0" :rowspan="entry.records.length"
                                        :class="[tdClass, 'tabular-nums']">
                                        <span v-if="entry.ttl !== null">{{ formatDurationSeconds(entry.ttl, locale) }}</span>
                                        <span v-else class="text-muted-foreground">—</span>
                                    </td>
                                </tr>
                            </template>
                        </tbody>
                    </table>
                </div>
            </template>
        </div>
    </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { Icon } from '@iconify/vue';
import { trackEvent } from '@/utils/analytics';
import { isValidDomain } from '@/utils/ip/valid-ip.js';
import { DNS_RECORD_TYPES } from '@/utils/features/dns-record-types.js';
import { dnsFailureKeys, dnsRowStatus } from '@/utils/features/dns-resolver-status.js';
import {
    ADDRESS_TYPES, answerGroupTables, groupDnsAnswers, resolverTableRows,
} from '@/utils/features/dns-resolver-view.js';
import { formatDurationSeconds } from '@/utils/time-utils.js';
import { toApiTag } from '@/utils/locale-registry.js';
import getCountryName from '@/utils/country-name.js';
import DnsOwnerCells from './dns-resolver/DnsOwnerCells.vue';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ButtonGroup } from '@/components/ui/button-group';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { JnTooltip } from '@/components/ui/tooltip';
import { CircleQuestionMark, Play } from '@lucide/vue';
import { Label } from '@/components/ui/label';
import { useMainStore } from '@/store';

const { t, locale } = useI18n();
const store = useMainStore();
const isMobile = computed(() => store.isMobile);

const queryURL = ref('');
const queryType = ref('A');
const dnsCheckStatus = ref('idle');
const errorMsg = ref('');
const countryFilter = ref('all');
// The last run's rows, its record type and the answered IPs' owners.
const rawResults = ref([]);
const runType = ref('A');
const ipInfo = ref({});
// 'answer' (grouped) or 'resolver' (the table).
const view = ref('answer');

const recordTypes = DNS_RECORD_TYPES;

// Filter pills, matching IpCalculator's tag row.
const tagClass = 'group h-7 rounded-full px-2.5 text-xs cursor-pointer';
const thClass = 'text-left px-4 py-2.5 text-xs font-medium text-muted-foreground uppercase tracking-wide whitespace-nowrap';
// Every cell top-aligned, so a rowspan cell lines up with its first record.
const tdClass = 'px-4 py-2.5 whitespace-nowrap align-top';
const resolverCellClass = 'whitespace-nowrap font-medium';

const validateInput = (input) => {
    input = input.trim();
    if (!input.match(/^https?:\/\//)) input = 'http://' + input;
    try {
        const url = new URL(input);
        if (isValidDomain(url.hostname)) return url.hostname;
    } catch { /* noop */ }
    errorMsg.value = t('dnsresolver.invalidURL');
    return null;
};

const changeType = (type) => {
    queryType.value = type;
};

const onSubmit = () => {
    trackEvent('Section', 'StartClick', 'DNSResolver');
    errorMsg.value = '';
    const hostname = validateInput(queryURL.value);
    const type = queryType.value;
    if (hostname) getDNSResults(hostname, type);
};

const getDNSResults = async (hostname, type) => {
    rawResults.value = [];
    ipInfo.value = {};
    dnsCheckStatus.value = 'running';
    try {
        const params = new URLSearchParams({ hostname, type, lang: toApiTag(locale.value) });
        const response = await fetch(`/api/dnsresolver?${params}`);
        if (!response.ok) throw new Error('Network response was not ok');
        const data = await response.json();
        runType.value = type;
        processResults(data);
        dnsCheckStatus.value = 'idle';
        errorMsg.value = '';
    } catch (error) {
        console.error('Error fetching DNS results:', error);
        dnsCheckStatus.value = 'idle';
        errorMsg.value = t('dnsresolver.fetchError');
    }
};

// Keep the API's { id, provider, country, type, result, status, code, ttl }
// rows and the `ipInfo` owner map as they come.
const processResults = (data) => {
    if (!Array.isArray(data.results)) return;
    rawResults.value = data.results;
    ipInfo.value = data.ipInfo && typeof data.ipInfo === 'object' ? data.ipInfo : {};
    // A previously selected region may be absent from the new result set.
    if (countryFilter.value !== 'all' && !resultCountries.value.includes(countryFilter.value)) {
        countryFilter.value = 'all';
    }
};

// Protocol marker beside a provider name.
const protocolLabel = (type) => (type === 'doh' ? 'DoH 🔒' : 'DNS');

// Localized label and tooltip of a row with no answer, raw code in brackets.
const failureOf = (row) => {
    const keys = dnsFailureKeys(dnsRowStatus(row)) ?? dnsFailureKeys('nodata');
    const hint = t(keys.hint);
    return {
        label: t(keys.label),
        hint: row.code ? t('dnsresolver.HintWithCode', { hint, code: row.code }) : hint,
    };
};

const isAddress = computed(() => ADDRESS_TYPES.has(runType.value));
// Columns a failed row's reason spans: Answer, plus Country / ASN / Organization / TTL.
const answerColspan = computed(() => (isAddress.value ? 5 : 1));

const grouped = computed(() => groupDnsAnswers(rawResults.value, runType.value));
const answerGroups = computed(() => answerGroupTables(grouped.value.groups, runType.value, ipInfo.value));
const failedRows = computed(() => grouped.value.failed.map((row) => ({ ...row, failure: failureOf(row) })));

const resolverRows = computed(() => resolverTableRows(rawResults.value, runType.value, ipInfo.value)
    .map((entry) => ({ ...entry, failure: entry.failed ? failureOf(entry.row) : null })));

// Countries present in the results, first-appearance order.
const resultCountries = computed(() => [...new Set(rawResults.value.map((r) => r.country))]);

const filteredResolverRows = computed(() => (countryFilter.value === 'all'
    ? resolverRows.value
    : resolverRows.value.filter((entry) => entry.row.country === countryFilter.value)));

// Localized country name via Intl.DisplayNames; fall back to the raw code.
const countryName = (code) => getCountryName(code, locale.value) || code;
</script>
