<!-- One Browser Information parameter group: icon + title and a compact
     label — value list. -->
<template>
    <Card>
        <CardContent class="p-4 md:p-6 space-y-2">
            <BrowserInfoCardHeader :icon="icon" :title="t(`browserinfo.groups.${group.id}`)" />

            <!-- Label left, value right; a note line only where it means something -->
            <dl class="divide-y text-sm">
                <div v-for="item in group.rows" :key="item.id" class="flex items-start justify-between gap-4 py-2">
                    <dt class="max-w-[55%] text-muted-foreground">{{ t(`browserinfo.rows.${item.id}`) }}</dt>
                    <dd class="m-0 min-w-0 text-right">
                        <span v-if="item.value.type === 'na'" class="block whitespace-nowrap text-muted-foreground">
                            {{ t('browserinfo.value.notProvided') }}
                        </span>
                        <span v-else class="block truncate whitespace-nowrap" :class="item.value.mono && 'font-mono'"
                            :title="valueText(item.value)">{{ valueText(item.value) }}</span>
                        <span v-if="item.notes.length" class="block text-xs text-muted-foreground">
                            {{ notesText(item.notes) }}
                        </span>
                    </dd>
                </div>
            </dl>
        </CardContent>
    </Card>
</template>

<script setup>
import { useI18n } from 'vue-i18n';
import { Card, CardContent } from '@/components/ui/card';
import BrowserInfoCardHeader from './BrowserInfoCardHeader.vue';

defineProps({
    group: { type: Object, required: true },
    icon: { type: [Object, Function], required: true },
});

const { t } = useI18n();

const valueText = (value) => {
    if (value.type === 'text') return value.text;
    if (value.type === 'bool') return t(`browserinfo.value.bool.${value.labels}.${value.value ? 'yes' : 'no'}`);
    if (value.type === 'key') return t(`browserinfo.value.${value.key}`, value.params ?? {});
    return '';
};

const notesText = (notes) => notes
    .map((item) => t(`browserinfo.note.${item.key}`, item.params ?? {}))
    .join(' · ');
</script>
