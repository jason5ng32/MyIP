<!--
  4 Clans x 4 Archetypes field-guide grid for Cyber Archetype Atlas. Always
  visible below the main stage: renders bust-framed character cards where only
  the card's outer showcase border clips the lower body (never an inner box),
  highlights the visitor's own measured archetype, and opens the Field-Guide Entry
  dialog when any card is clicked. Each clan group binds its colour once as `--clan`.
-->

<template>
    <section class="space-y-5">
        <div class="space-y-1">
            <h2 class="text-xl font-semibold tracking-tight m-0">
                {{ t('cyberatlas.atlas.title') }}
            </h2>
            <p class="text-sm text-muted-foreground mt-2 mb-0">
                {{ t('cyberatlas.atlas.subtitle') }}
            </p>
        </div>

        <div class="space-y-5">
            <div v-for="group in clanGroups" :key="group.clan.id" class="space-y-3" :style="group.vars">
                <div class="flex flex-wrap items-center gap-2">
                    <span class="size-2.5 rounded-full shrink-0 bg-(--clan)" aria-hidden="true" />
                    <h3 class="text-base font-semibold tracking-tight m-0">
                        {{ t(`cyberatlas.clans.${group.clan.id}.name`) }}
                    </h3>
                    <span
                        class="inline-flex items-center rounded-md border border-(--clan)/30 bg-(--clan)/12 px-1.5 py-0.5 font-mono text-[11px] font-semibold"
                    >
                        {{ group.clan.id }}--
                    </span>
                    <span class="text-xs text-muted-foreground">
                        {{ t(`cyberatlas.clans.${group.clan.id}.tagline`) }}
                    </span>
                </div>

                <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <button
                        v-for="item in group.archetypes"
                        :key="item.code"
                        type="button"
                        aria-haspopup="dialog"
                        class="group flex flex-col overflow-hidden rounded-xl border text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        :class="item.code === measuredCode
                            ? 'border-(--clan) bg-(--clan)/10 ring-1 ring-(--clan)'
                            : 'bg-card hover:border-(--clan)/45 hover:bg-muted/30'"
                        @click="$emit('select', item.code)"
                    >
                        <!-- Full-bleed card showcase: clips strictly at card borders & bottom divider -->
                        <div
                            class="relative w-full h-44 flex items-start justify-center pt-2 overflow-hidden bg-linear-to-b from-(--clan)/14 via-(--clan)/5 to-transparent border-b border-border/50"
                        >
                            <ArchetypeTotem
                                :code="item.code"
                                :size="BUST_IMG_HEIGHT"
                                decorative
                                class="max-w-none transition-transform duration-300 ease-out motion-reduce:transition-none origin-[50%_22%] group-hover:scale-105"
                            />
                            <Badge
                                v-if="item.code === measuredCode"
                                variant="secondary"
                                class="absolute top-2 right-2 h-4.5 px-1.5 text-[10px]"
                            >
                                {{ t('cyberatlas.atlas.mineTag') }}
                            </Badge>
                        </div>

                        <!-- Bottom nameplate -->
                        <div class="w-full px-3 py-2.5 space-y-0.5 bg-card/60">
                            <span class="block font-mono text-xs font-bold tracking-wider text-(--clan)">
                                {{ item.code }}
                            </span>
                            <p class="text-sm font-semibold text-foreground truncate m-0">
                                {{ t(`cyberatlas.archetypes.${item.code}.name`) }}
                            </p>
                        </div>
                    </button>
                </div>
            </div>
        </div>
    </section>
</template>

<script setup>
import { useI18n } from 'vue-i18n';
import { CYBER_ARCHETYPES, clanOf } from '@/data/cyber-atlas.js';
import { clanCssVars } from '@/utils/features/cyber-atlas/css-vars.js';
import { Badge } from '@/components/ui/badge';
import ArchetypeTotem from './ArchetypeTotem.vue';

defineProps({
    measuredCode: { type: String, default: '' },
});

defineEmits(['select']);

const { t } = useI18n();

const BUST_IMG_HEIGHT = 286;
const CLAN_ORDER = ['RS', 'RO', 'NS', 'NO'];

const clanGroups = CLAN_ORDER.map((clanId) => ({
    clan: clanOf(clanId),
    vars: clanCssVars(clanOf(clanId).palette),
    archetypes: CYBER_ARCHETYPES.filter((item) => item.clan === clanId),
}));
</script>
