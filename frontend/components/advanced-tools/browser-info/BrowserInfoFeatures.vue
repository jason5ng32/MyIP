<!-- Browser Information's feature support card: supported features first,
     each side in registry order. -->
<template>
    <Card>
        <CardContent class="p-4 md:p-6 space-y-3">
            <BrowserInfoCardHeader :icon="Puzzle" :title="t('browserinfo.features.title')"
                :aside="t('browserinfo.features.count', { n: features.supported, total: features.total })" />

            <!-- Supported: filled chips; not supported: dashed outline -->
            <ul class="flex flex-wrap gap-1.5">
                <li v-for="item in sorted" :key="item.id"
                    class="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs"
                    :class="item.raw === true
                        ? 'border-transparent bg-secondary text-secondary-foreground'
                        : 'border-dashed text-muted-foreground'">
                    {{ item.name }}
                    <span v-if="item.raw !== true" class="sr-only">({{ t('browserinfo.features.notSupported') }})</span>
                </li>
            </ul>
        </CardContent>
    </Card>
</template>

<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { Puzzle } from '@lucide/vue';
import { Card, CardContent } from '@/components/ui/card';
import BrowserInfoCardHeader from './BrowserInfoCardHeader.vue';

const props = defineProps({
    features: { type: Object, required: true },
});

const { t } = useI18n();

const sorted = computed(() => [
    ...props.features.items.filter((item) => item.raw === true),
    ...props.features.items.filter((item) => item.raw !== true),
]);
</script>
