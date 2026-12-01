<!--
  Cyber Archetype Atlas — 16-type internet persona classifier and
  interactive field guide under Reference. Lazily loads its standalone per-locale
  copy dataset, steps the visitor through four sequential trait checks in a
  sticky left column paired with a standalone right reveal stage, keeps the
  16-archetype field guide decoupled in a detail dialog, and supports shareable
  posters for the visitor's revealed archetype, with its rarity from the
  archetype tally on both (only with user storage).
-->

<template>
    <div class="cyber-atlas-section my-4 space-y-6">
        <div v-if="!i18nReady" class="flex justify-center py-12">
            <Spinner class="size-6 text-info" />
        </div>

        <template v-else>
            <div class="text-sm text-muted-foreground leading-relaxed">
                <p class="m-0">{{ t('cyberatlas.Note') }}</p>
            </div>

            <!-- Separated two-column workspace: sticky 4-step rail + reveal stage -->
            <div class="grid grid-cols-1 lg:grid-cols-[360px_minmax(0,1fr)] gap-6">
                <aside class="lg:self-start lg:sticky lg:top-20">
                    <ArchetypeStepRail
                        :steps="stepItems"
                        :unlocked-count="unlockedCount"
                        @check-step="checkStep"
                    />
                </aside>

                <div class="min-w-0 flex flex-col">
                    <ArchetypeMainStage
                        :evaluation="revealedEvaluation"
                        :collected-letters="collectedLetters"
                        :unlocked-count="unlockedCount"
                        :rarity-label="rarityLabel"
                        @open-poster="openPoster"
                    />
                </div>
            </div>

            <!-- Bottom 16-archetype field guide -->
            <ArchetypeAtlasGrid
                :measured-code="revealedEvaluation?.code || ''"
                @select="openArchetypeDetail"
            />

            <!-- Lightweight encyclopedia modal for inspecting any of the 16 archetypes -->
            <ArchetypeDetailDialog
                :code="inspectedCode"
                :measured-code="revealedEvaluation?.code || ''"
                @close="closeArchetypeDetail"
                @step="stepArchetypeDetail"
            />

            <!-- Standalone share poster exclusively for the user's revealed archetype -->
            <ArchetypePosterDialog
                v-if="revealedEvaluation"
                v-model:open="posterOpen"
                :evaluation="revealedEvaluation"
                :rarity-label="rarityLabel"
            />
        </template>
    </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useMainStore } from '@/store';
import { datasetLoaders, loadLocaleDataset } from '@/utils/locale-datasets.js';
import { useCyberAtlas } from '@/composables/use-cyber-atlas.js';
import { useCyberAtlasTally } from '@/composables/use-cyber-atlas-tally.js';
import { trackEvent } from '@/utils/analytics.js';
import { formatRarity } from '@/utils/features/cyber-atlas/rarity.js';
import { Spinner } from '@/components/ui/spinner';
import ArchetypeAtlasGrid from './cyber-atlas/ArchetypeAtlasGrid.vue';
import ArchetypeDetailDialog from './cyber-atlas/ArchetypeDetailDialog.vue';
import ArchetypeMainStage from './cyber-atlas/ArchetypeMainStage.vue';
import ArchetypePosterDialog from './cyber-atlas/ArchetypePosterDialog.vue';
import ArchetypeStepRail from './cyber-atlas/ArchetypeStepRail.vue';

const { t, locale, mergeLocaleMessage } = useI18n();

// Cyber Archetype copy lives in its own per-locale JSON chunk loaded on demand
// and merged into i18n under the active locale, keeping the main bundle lean.
const archetypeLoaders = datasetLoaders(import.meta.glob('../../locales/cyber-atlas/*.json'));
const archetypeCache = new Map();
const merged = new Set();
const i18nReady = ref(false);

watch(locale, async (loc) => {
    i18nReady.value = false;
    const pack = await loadLocaleDataset(archetypeLoaders, loc, archetypeCache);
    if (loc !== locale.value) return;
    if (pack) {
        if (!merged.has(loc)) mergeLocaleMessage(loc, pack.data);
        merged.add(loc);
    } else {
        console.error('Cyber Archetype copy unavailable in every locale; rendering keys');
    }
    i18nReady.value = true;
}, { immediate: true });

const {
    stepItems,
    unlockedCount,
    collectedLetters,
    checkStep,
    revealedEvaluation,
    inspectedCode,
    openArchetypeDetail,
    closeArchetypeDetail,
    stepArchetypeDetail,
} = useCyberAtlas({ store: useMainStore() });

// Rarity of the revealed archetype, null without user storage or on failure;
// an empty label hides it on the stage and the poster.
const archetypeRarity = useCyberAtlasTally(revealedEvaluation);
const rarityLabel = computed(() => (archetypeRarity.value === null
    ? ''
    : t('cyberatlas.format.rarity', { pct: formatRarity(archetypeRarity.value, locale.value) })));

const posterOpen = ref(false);

const openPoster = () => {
    if (!revealedEvaluation.value) return;
    posterOpen.value = true;
    trackEvent('CyberAtlas', 'PosterOpen', revealedEvaluation.value.code);
};
</script>
