<template>
    <!-- Rule Test: each card is one test hostname; a run shows the exit each
        hostname actually left through, then the run's figures. -->
    <div class="rule-test-section my-4 space-y-4">
        <!-- Top note -->
        <p class="text-sm text-muted-foreground">{{ t('ruletest.Note', { n: ruleTests.length }) }}</p>

        <!-- Run + setup guide toggle; the guide expands below them -->
        <Collapsible v-model:open="guideOpen" class="space-y-3">
            <div class="flex flex-wrap gap-2">
                <Button variant="action" :disabled="isRunning" class="cursor-pointer" data-page-focus
                    @click="runTest">
                    <Spinner v-if="isRunning" />
                    <RotateCw v-else-if="hasRun" class="size-4 shrink-0" />
                    <Play v-else class="size-4 shrink-0" />
                    {{ hasRun ? t('ruletest.RunAgain') : t('ruletest.Run') }}
                </Button>
                <CollapsibleTrigger as-child>
                    <Button variant="outline" class="cursor-pointer" :aria-expanded="guideOpen">
                        <BookOpen class="size-4 shrink-0" />
                        {{ t('ruletest.GuideToggle') }}
                        <ChevronDown class="size-4 shrink-0 transition-transform duration-200"
                            :class="guideOpen ? 'rotate-180' : ''" />
                    </Button>
                </CollapsibleTrigger>
            </div>

            <CollapsibleContent>
                <Card>
                    <CardContent class="p-4 space-y-3">
                        <!-- Format switch -->
                        <ToggleGroup :model-value="snippetFormat" type="single" variant="outline" :spacing="2"
                            class="w-full flex-wrap justify-start"
                            @update:model-value="(v) => v && (snippetFormat = v)">
                            <ToggleGroupItem v-for="format in RULE_SNIPPET_FORMATS" :key="format" :value="format"
                                :class="tagClass">
                                {{ t(`ruletest.Guide.Formats.${format}`) }}
                            </ToggleGroupItem>
                        </ToggleGroup>
                        <p class="text-sm text-muted-foreground">{{ t(`ruletest.Guide.Hints.${snippetFormat}`) }}</p>

                        <!-- Snippet + copy -->
                        <div class="relative">
                            <pre
                                class="p-4 pr-10 rounded-md bg-muted/50 text-xs leading-relaxed font-mono whitespace-pre overflow-auto max-h-72">{{ snippets[snippetFormat] }}</pre>
                            <CopyButton :value="() => snippets[snippetFormat]" :tooltip="t('ruletest.Guide.Copy')"
                                class="absolute top-2 right-2" />
                        </div>

                        <p class="text-sm text-muted-foreground">
                            {{ t('ruletest.Guide.Note', { placeholder: RULE_POLICY_PLACEHOLDER }) }}
                        </p>
                    </CardContent>
                </Card>
            </CollapsibleContent>
        </Collapsible>

        <!-- Run progress: status dot + stage text + percent, then the bar -->
        <Card v-if="isRunning">
            <CardContent class="px-4 py-6 space-y-3">
                <div class="flex items-start justify-between gap-3">
                    <p class="text-sm m-0 flex items-start gap-2 min-w-0 flex-1">
                        <span class="relative flex shrink-0 mt-1.5">
                            <span
                                class="absolute inline-flex size-2 rounded-full bg-info opacity-75 animate-ping"></span>
                            <span class="relative inline-flex size-2 rounded-full bg-info"></span>
                        </span>
                        <span class="min-w-0 wrap-break-word">{{ t('ruletest.Progress', progress) }}</span>
                    </p>
                    <span class="shrink-0 text-xs text-muted-foreground font-mono tabular-nums pt-0.5">
                        {{ progress.percent }}%
                    </span>
                </div>
                <Progress :model-value="progress.percent" class="h-2" indicator-class="bg-info" />
            </CardContent>
        </Card>

        <!-- Figures of the last finished run, in the progress block's place -->
        <Card v-else-if="summary">
            <CardContent class="px-4 py-6 space-y-4">
                <dl class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-y-6 lg:divide-x">
                    <!-- dt first for semantics, shown under its number -->
                    <div v-for="stat in summaryStats" :key="stat.key"
                        class="flex flex-col-reverse items-center gap-1 px-2 py-2 text-center">
                        <dt class="text-sm font-medium text-foreground">{{ stat.label }}</dt>
                        <dd class="text-3xl md:text-4xl font-semibold tabular-nums text-success">{{ stat.value }}</dd>
                    </div>
                </dl>

                <!-- Single-exit case only -->
                <p v-if="summary.sameExit" class="text-sm text-muted-foreground text-center">
                    {{ t('ruletest.Summary.SameExit') }}
                    <button type="button" class="underline underline-offset-2 cursor-pointer"
                        @click="guideOpen = true">{{ t('ruletest.GuideToggle') }}</button>
                </p>
            </CardContent>
        </Card>

        <!-- Card grid -->
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            <Card v-for="test in ruleTests" :key="test.id"
                class="keyboard-shortcut-card jn-card transition-transform duration-300 ease-out hover:-translate-y-1.5">
                <CardContent class="p-4 min-w-0">
                    <!-- Top: icon + name + #id -->
                    <div class="flex flex-col gap-2 mb-1 w-full min-w-0">
                        <div class="flex items-center gap-2 min-w-0 w-full">
                            <Waypoints class="size-6 text-muted-foreground shrink-0" />
                            <span class="text-base font-medium truncate min-w-0 flex-1">{{ test.name }}</span>
                            <span class="font-mono text-muted-foreground">#{{ test.id }}</span>
                        </div>

                    </div>

                    <!-- URL (secondary information) -->
                    <p v-if="test.url" class="w-full min-w-0 mb-1 text-xs font-mono text-muted-foreground truncate"
                        :title="test.url">
                        {{ test.url }}
                    </p>

                    <!-- IP row: status light + IP -->
                    <div class="flex items-center gap-1.5 text-base mb-3 min-w-0 min-h-6">
                        <span class="relative flex shrink-0">
                            <span v-if="toneOf(test) === 'wait' && isRunning"
                                class="absolute inline-flex size-2 rounded-full bg-info opacity-75 animate-ping"></span>
                            <span class="relative inline-flex size-2 rounded-full"
                                :class="dotClass(toneOf(test))"></span>
                        </span>
                        <FitText :text="test.ip" :tiers="INLINE_TIERS" :title="test.ip" class="font-mono min-w-0"
                            :class="textClass(toneOf(test))" />
                    </div>

                    <!-- ISP + Country sub-block -->
                    <dl class="rounded-md bg-muted/50 p-3 space-y-2 text-sm">
                        <div>
                            <dt class="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
                                <EthernetPort class="size-3.5" />
                                <span>{{ t('ipInfos.ISP') }}</span>
                            </dt>
                            <dd class="font-medium wrap-break-word" :title="test.org">
                                <span v-if="!isFieldPending(test.org)">{{ test.org }}</span>
                                <span v-else class="text-muted-foreground font-normal">—</span>
                            </dd>
                        </div>
                        <div>
                            <dt class="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
                                <MapPin class="size-3.5" />
                                <span>{{ t('ruletest.Country') }}</span>
                            </dt>
                            <dd class="font-medium flex items-center gap-1.5 flex-wrap">
                                <template v-if="!isFieldPending(test.country)">
                                    <Icon v-if="test.country_code"
                                        :icon="'circle-flags:' + test.country_code.toLowerCase()"
                                        class="shrink-0 size-4" />
                                    <span class="wrap-break-word">{{ test.country }}</span>
                                </template>
                                <span v-else class="text-muted-foreground font-normal">—</span>
                            </dd>
                        </div>
                    </dl>
                </CardContent>
            </Card>
        </div>
    </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import { useMainStore } from '@/store';
import { useI18n } from 'vue-i18n';
import { emitAppEvent } from '@/utils/app-events.js';
import { parseTrace } from '@/utils/ip/parse-trace.js';
import { isValidIP } from '@/utils/ip/valid-ip.js';
import getCountryName from '@/utils/country-name.js';
import {
    RULE_POLICY_PLACEHOLDER,
    RULE_SNIPPET_FORMATS,
    buildRuleSnippets,
    ruleTestProgress,
    summarizeRuleTest,
} from '@/utils/features/rule-test.js';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import { Progress } from '@/components/ui/progress';
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from '@/components/ui/collapsible';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useStatusTone, ipFieldTone, isFieldPending as isFieldPendingShared } from '@/composables/use-status-tone.js';
import { useMaxmind } from '@/composables/use-maxmind.js';
import { Icon } from '@iconify/vue';
import { BookOpen, ChevronDown, EthernetPort, MapPin, Play, RotateCw, Waypoints } from '@lucide/vue';
import FitText from '@/components/widgets/FitText.vue';
import CopyButton from '@/components/widgets/CopyButton.vue';
import { INLINE_TIERS } from '@/composables/use-fit-text.js';

const { t } = useI18n();

const store = useMainStore();
const lang = computed(() => store.lang);
const { dotClass, textClass } = useStatusTone();
const { lookupMaxmind } = useMaxmind();

const TEST_COUNT = 12;
const TEST_HOSTS = Array.from({ length: TEST_COUNT }, (_, index) => `ptest-${index + 1}.ipcheck.ing`);

const createDefaultCard = () => ({
    name: t('ruletest.Name'),
    ip: t('ruletest.StatusWait'),
    country_code: '',
    country: t('ruletest.StatusWait'),
    org: t('ruletest.StatusWait'),
});

const ruleTests = ref(TEST_HOSTS.map((url, index) => ({
    id: index + 1,
    url,
    ...createDefaultCard(),
})));

const IPArray = ref([]);
const testCount = ref(ruleTests.value.length);

// Run state: 'idle' before the first click, then 'running' / 'done'.
const status = ref('idle');
const doneCount = ref(0);
const summary = ref(null);
const isRunning = computed(() => status.value === 'running');
const hasRun = computed(() => status.value === 'done');
const progress = computed(() => ruleTestProgress(doneCount.value, testCount.value));

// Setup guide
const guideOpen = ref(false);
const snippetFormat = ref(RULE_SNIPPET_FORMATS[0]);
const snippets = buildRuleSnippets(TEST_HOSTS, RULE_POLICY_PLACEHOLDER);
const tagClass = 'group h-7 rounded-full px-2.5 text-xs cursor-pointer';

const statusLabels = () => ({
    waitLabels: [t('ruletest.StatusWait'), t('ruletest.StatusTesting')],
    errorLabels: t('ruletest.StatusError'),
});

// Business status → 4 tone levels
const toneOf = (test) => ipFieldTone(test.ip, statusLabels());

const isFieldPending = (value) => isFieldPendingShared(value, statusLabels());

// The summary's four figures; entries read answered / total when some failed.
const summaryStats = computed(() => {
    const run = summary.value;
    if (!run) return [];
    return [
        {
            key: 'entries',
            label: run.failed ? t('ruletest.Summary.Answered') : t('ruletest.Summary.Entries'),
            value: run.failed ? `${run.answered} / ${run.total}` : run.total,
        },
        { key: 'exits', label: t('ruletest.Summary.Exits'), value: run.exitCount },
        { key: 'regions', label: t('ruletest.Summary.Regions'), value: run.countryCount },
        { key: 'networks', label: t('ruletest.Summary.Networks'), value: run.networkCount },
        { key: 'ipv4', label: t('ruletest.Summary.IPv4'), value: run.ipv4Count },
        { key: 'ipv6', label: t('ruletest.Summary.IPv6'), value: run.ipv6Count },
    ];
});

const markFailed = (id) => {
    ruleTests.value[id].ip = t('ruletest.StatusError');
    ruleTests.value[id].country_code = '';
    ruleTests.value[id].country = t('ruletest.StatusError');
    ruleTests.value[id].org = t('ruletest.StatusError');
};

const fetchTrace = async (id, url) => {
    try {
        const response = await fetch(`https://${url}/cdn-cgi/trace`);
        const data = await response.text();
        const { ip, loc: country = '' } = parseTrace(data);
        // A trace without an IP is an answer with no exit to show.
        if (!ip) {
            markFailed(id);
            return;
        }
        ruleTests.value[id].ip = ip;
        IPArray.value = [...IPArray.value, { ip, country }];
        if (country) {
            ruleTests.value[id].country_code = country;
            ruleTests.value[id].country = getCountryName(country, lang.value);
        }
        // Enrich with MaxMind for ISP. Trace gives IP + country code but
        // no org — MaxMind fills that gap. Country resolution stays on
        // trace (authoritative for each ptest worker's egress), so a
        // MaxMind miss leaves the existing country untouched.
        const geo = await lookupMaxmind(ip);
        ruleTests.value[id].org = geo ? geo.org : t('ruletest.StatusError');
        if (geo) {
            // Back-fill details for the Globalping picker.
            IPArray.value = [...IPArray.value, {
                ip,
                country,
                location: ruleTests.value[id].country || geo.country,
                asn: geo.asn,
                org: geo.org,
            }];
        }
    } catch (error) {
        markFailed(id);
        console.error('Error fetching Data:', error);
    }
};

const finishRun = () => {
    status.value = 'done';
    summary.value = summarizeRuleTest(ruleTests.value.map((test) => ({
        id: test.id,
        ip: test.ip,
        country_code: test.country_code,
        org: isFieldPending(test.org) ? '' : test.org,
    })));
    // Achievement rule (CrossingTheWall) lives in data/achievement-rules.js;
    // the report collector consumes the per-worker details. A failed
    // test holds a status string, not an IP, and is not counted.
    emitAppEvent('ruletest:finished', {
        uniqueIPCount: new Set(ruleTests.value.map((test) => test.ip).filter(isValidIP)).size,
        workers: ruleTests.value.map((test) => ({
            id: test.id,
            ip: test.ip,
            country_code: test.country_code,
            org: test.org,
        })),
    });
};

// One click runs every hostname in turn; cards fill as each answers.
const runTest = () => {
    if (isRunning.value) return;
    status.value = 'running';
    doneCount.value = 0;
    ruleTests.value.forEach((test) => {
        test.ip = t('ruletest.StatusTesting');
        test.country = t('ruletest.StatusTesting');
        test.country_code = '';
        test.org = t('ruletest.StatusTesting');
    });

    const processTest = async (index) => {
        if (index >= testCount.value) return;
        try {
            await fetchTrace(index, ruleTests.value[index].url);
        } catch (error) {
            console.error('Error fetching Data:', error);
        } finally {
            doneCount.value = index + 1;
            if (index === testCount.value - 1) finishRun();
            else processTest(index + 1);
        }
    };

    processTest(0);
};

watch(IPArray, () => {
    store.updateAllIPs(IPArray.value);
}, { deep: true });
</script>
