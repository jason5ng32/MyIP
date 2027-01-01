<!-- Browser Information's fingerprint card: the overall value, what it is,
     each group's part and the rendering components' raw readings. -->
<template>
    <Card>
        <CardContent class="p-4 md:p-6 space-y-3">
            <BrowserInfoCardHeader :icon="Fingerprint" :title="t('browserinfo.fingerprint.title')" />

            <!-- Overall value beside what it is -->
            <div class="flex flex-col gap-2 md:flex-row md:items-center md:gap-6">
                <p v-if="fingerprint.overall" class="shrink-0 font-mono text-2xl font-semibold tracking-tight">
                    {{ fingerprint.overall }}
                </p>
                <p class="text-sm text-muted-foreground">{{ t('browserinfo.fingerprint.explain') }}</p>
            </div>

            <template v-if="fingerprint.overall">
                <!-- Each group's part -->
                <ul class="flex flex-wrap gap-1.5">
                    <li v-for="part in fingerprint.parts" :key="part.id"
                        class="inline-flex items-center gap-1.5 rounded-md bg-muted px-2 py-1 text-xs">
                        <span class="text-muted-foreground">{{ t(`browserinfo.fingerprint.parts.${part.id}`) }}</span>
                        <span class="font-mono">{{ part.value }}</span>
                    </li>
                </ul>
                <p class="text-xs text-muted-foreground">{{ t('browserinfo.fingerprint.compare') }}</p>
            </template>
            <p v-else class="text-sm">{{ t('browserinfo.fingerprint.unavailable') }}</p>

            <BrowserInfoRawData v-if="fingerprint.components.length" :components="fingerprint.components" />
        </CardContent>
    </Card>
</template>

<script setup>
import { useI18n } from 'vue-i18n';
import { Fingerprint } from '@lucide/vue';
import { Card, CardContent } from '@/components/ui/card';
import BrowserInfoCardHeader from './BrowserInfoCardHeader.vue';
import BrowserInfoRawData from './BrowserInfoRawData.vue';

defineProps({
    fingerprint: { type: Object, required: true },
});

const { t } = useI18n();
</script>
