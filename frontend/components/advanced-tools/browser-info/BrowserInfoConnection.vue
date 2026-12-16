<!-- Browser Information's encrypted-connection card: the connection between
     this browser and a public test endpoint, shown only when its trace answered. -->
<template>
    <Card>
        <CardContent class="p-4 md:p-6 space-y-3">
            <BrowserInfoCardHeader :icon="Lock" :title="t('browserinfo.connection.title')" />

            <!-- Key exchange · TLS -->
            <div class="grid grid-cols-2 gap-2">
                <BrowserInfoTile :label="t('browserinfo.connection.tiles.kex')"
                    :value="kexLabel" :mono="!connection.kex?.kind"
                    :sub="connection.kex?.kind ? connection.kex.raw : ''" sub-mono />
                <BrowserInfoTile :label="t('browserinfo.connection.tiles.tls')" :value="connection.tls ?? ''" />
            </div>

            <p class="text-xs text-muted-foreground">{{ t('browserinfo.connection.note') }}</p>
        </CardContent>
    </Card>
</template>

<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { Lock } from '@lucide/vue';
import { Card, CardContent } from '@/components/ui/card';
import BrowserInfoTile from './BrowserInfoTile.vue';
import BrowserInfoCardHeader from './BrowserInfoCardHeader.vue';

const props = defineProps({
    connection: { type: Object, required: true },
});

const { t } = useI18n();

// A known hybrid reads by its kind, the group name under it; others raw.
const kexLabel = computed(() => {
    const kex = props.connection.kex;
    if (!kex) return '';
    return kex.kind ? t(`browserinfo.connection.kexKind.${kex.kind}`) : kex.raw;
});
</script>
