<template>
    <!-- A route hijack's description sentence, in the slot and style of
        Radar's description paragraph: whose address blocks, which ones, who
        announced them and how many vantage points saw it. -->
    <p v-if="story" class="m-0 mt-1 wrap-break-word text-xs leading-relaxed text-muted-foreground">
        <i18n-t keypath="nav.pulse.outages.hijackStory" :plural="story.prefixCount" scope="global">
            <template #count>{{ formatCount(story.prefixCount) }}</template>
            <template #victim>
                <i18n-t v-if="story.otherVictims > 0" keypath="nav.pulse.outages.hijackVictims"
                    :plural="story.otherVictims" scope="global">
                    <template #as>{{ story.victim }}</template>
                    <template #others>{{ formatCount(story.otherVictims) }}</template>
                </i18n-t>
                <template v-else>{{ story.victim }}</template>
            </template>
            <template #prefixes>
                <i18n-t v-if="story.morePrefixes" keypath="nav.pulse.outages.hijackPrefixesMore" scope="global">
                    <template #list><PrefixList /></template>
                </i18n-t>
                <PrefixList v-else />
            </template>
            <template #hijacker>{{ story.hijacker }}</template>
            <template #peers>{{ t('nav.pulse.outages.hijackPeers', { n: formatCount(story.peers) }, story.peers) }}</template>
        </i18n-t>
    </p>
</template>

<script setup>
// Description sentence for one hijack row of PulseOutages.vue. The facts come
// from utils/features/pulse-hijack.js; the sentence is a locale message with
// slots, so the prefixes are set monospace in place.
import { computed, h } from 'vue';
import { useI18n } from 'vue-i18n';
import { describeHijack } from '@/utils/features/pulse-hijack.js';

const props = defineProps({
    event: { type: Object, required: true },
});

const { t, locale } = useI18n();

const story = computed(() => describeHijack(props.event));

const formatCount = (value) => value.toLocaleString(locale.value);

// The listed prefixes, monospace, joined by the locale's list separator.
const PrefixList = () => story.value.prefixes.flatMap((prefix, i) => [
    ...(i > 0 ? [t('nav.pulse.outages.listSeparator')] : []),
    h('span', { class: 'font-mono' }, prefix),
]);
</script>
