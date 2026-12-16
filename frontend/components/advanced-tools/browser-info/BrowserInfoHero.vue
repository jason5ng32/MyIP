<!-- Browser Information's hero card: the browser and its major version, the
     full version and engine, five fact tiles and the UA string. -->
<template>
    <Card>
        <CardContent class="p-4 md:p-6 space-y-4">
            <!-- Browser + major version, then full version · engine -->
            <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <p class="text-3xl font-semibold tracking-tight wrap-break-word"
                    :class="!title && 'text-muted-foreground'">
                    {{ title || t('browserinfo.value.notProvided') }}
                </p>
                <p v-if="versionLine" class="text-sm text-muted-foreground">{{ versionLine }}</p>
            </div>

            <!-- Fact tiles; equal heights per row, content top-aligned -->
            <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                <BrowserInfoTile v-for="tile in hero.tiles" :key="tile.id"
                    :label="t(`browserinfo.hero.tiles.${tile.id}`)"
                    :value="tileValue(tile)"
                    :sub="tileSub(tile)" />
            </div>

            <!-- The UA string as sent -->
             <div class="space-y-2">
            <div class="rounded-lg bg-muted p-3 ">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xs text-muted-foreground">{{ t('browserinfo.hero.ua') }}</span>
                    <CopyButton :value="hero.ua" class="hover:bg-muted-foreground/10" :aria-label="t('browserinfo.hero.copyUa')" :tooltip="t('browserinfo.hero.copyUa')" />
                </div>
                <div class="font-mono text-sm text-wrap text-primary font-bold">{{ hero.ua }}</div>
            </div>
            <div class="text-xs text-muted-foreground">{{ t('browserinfo.hero.uaNote') }}</div>
            </div>
        </CardContent>
    </Card>
</template>

<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { Card, CardContent } from '@/components/ui/card';
import CopyButton from '@/components/widgets/CopyButton.vue';
import BrowserInfoTile from './BrowserInfoTile.vue';

const props = defineProps({
    hero: { type: Object, required: true },
});

const { t } = useI18n();

const title = computed(() => [props.hero.name, props.hero.major].filter(Boolean).join(' '));

const versionLine = computed(() => {
    const { name, version, engine } = props.hero;
    const versionText = version || (name ? t('browserinfo.note.versionNotProvided') : null);
    return [versionText, engine].filter(Boolean).join(' · ');
});

const tileValue = (tile) => tile.parts
    .map((part) => (part.key ? t(`browserinfo.value.${part.key}`) : part.text))
    .join(' · ');

const tileSub = (tile) => {
    if (!tile.sub) return '';
    return tile.sub.key ? t(`browserinfo.note.${tile.sub.key}`) : tile.sub.text;
};
</script>
