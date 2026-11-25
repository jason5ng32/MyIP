<!--
  Right main stage for Cyber Archetype Atlas. Renders as its own
  standalone card: before reveal, displays a non-interactive 16-character
  staggered ensemble ("group photo") that narrows passively (16 -> 8 -> 4 -> 2)
  as the visitor unlocks traits alongside the 4-slot live letter lockbox; as
  soon as Step 4 completes, automatically transitions via a ceremonial reveal to
  an open character-select hero stage, 4-axis radar chart, and 2x2 breakdown;
  under the name, the archetype's rarity when known.
-->

<template>
    <div class="jn-card flex-1 flex flex-col rounded-xl border bg-card overflow-clip" :style="clanVars">
        <Transition name="archetype-stage" mode="out-in">
            <!-- State A: Pre-reveal 16-archetype ensemble & live 4-slot trait lockbox -->
            <div
                v-if="!evaluation"
                key="waiting"
                class="flex flex-1 min-h-96 flex-col items-center justify-center p-6 md:p-10 text-center gap-5"
            >
                <!-- Open unclipped 16-character group photo stage -->
                <div class="relative w-full max-w-2xl mx-auto pt-2 pb-1 pointer-events-none select-none" aria-hidden="true">
                    <!-- Ambient radial stage glow -->
                    <div
                        class="absolute -inset-x-4 inset-y-2 rounded-full bg-radial transition-colors duration-500"
                        :class="unlockedCount >= 2
                            ? 'from-(--clan)/16 via-(--clan)/4 to-transparent'
                            : 'from-muted/55 via-transparent to-transparent'"
                    />

                    <!-- Desktop / Tablet (`sm+`): 3-tier `5 + 6 + 5` unclipped chorus -->
                    <div class="relative max-sm:hidden">
                        <div
                            v-for="(tier, tierIdx) in ENSEMBLE_TIERS_DESKTOP"
                            :key="tierIdx"
                            class="flex items-start justify-center"
                            :class="tierIdx > 0 ? '-mt-[4.2%]' : undefined"
                        >
                            <div
                                v-for="code in tier"
                                :key="code"
                                class="relative shrink-0 transition-all duration-300 ease-out motion-reduce:transition-none"
                                :class="[
                                    desktopSlotWidthClass(tierIdx),
                                    memberStateClass(code, tierIdx),
                                ]"
                            >
                                <ArchetypeTotem
                                    :code="code"
                                    :size="220"
                                    decorative
                                    class="ensemble-bust w-full h-auto max-w-none block"
                                />
                            </div>
                        </div>
                    </div>

                    <!-- Mobile (`< sm`): 4-tier `4 x 4` staggered unclipped chorus -->
                    <div class="relative sm:hidden">
                        <div
                            v-for="(tier, tierIdx) in ENSEMBLE_TIERS_MOBILE"
                            :key="tierIdx"
                            class="flex items-start justify-center"
                            :class="[
                                tierIdx > 0 ? '-mt-[5.5%]' : undefined,
                                tierIdx % 2 === 0 ? 'pr-3' : 'pl-3',
                            ]"
                        >
                            <div
                                v-for="code in tier"
                                :key="code"
                                class="relative w-[30%] -mx-[2.4%] shrink-0 transition-all duration-300 ease-out motion-reduce:transition-none"
                                :class="memberStateClass(code, tierIdx)"
                            >
                                <ArchetypeTotem
                                    :code="code"
                                    :size="180"
                                    decorative
                                    class="ensemble-bust w-full h-auto max-w-none block"
                                />
                            </div>
                        </div>
                    </div>
                </div>

                <!-- 4-Slot Live Letter Lockbox -->
                <div class="flex items-center justify-center gap-2.5" aria-live="polite">
                    <div
                        v-for="slot in collectedLetters"
                        :key="slot.key"
                        class="flex size-11 sm:size-12 items-center justify-center rounded-xl border font-mono text-lg font-bold transition-colors"
                        :class="slotClass(slot)"
                    >
                        {{ slot.letter }}
                    </div>
                </div>

                <Badge variant="secondary" class="gap-1.5">
                    <Sparkles class="size-3.5" />
                    {{ t('cyberatlas.stage.waitingBadge', { done: unlockedCount }) }}
                </Badge>

                <div class="space-y-2 max-w-md">
                    <p class="text-sm text-muted-foreground leading-relaxed m-0">
                        {{ t('cyberatlas.stage.waitingDesc') }}
                    </p>
                </div>
            </div>

            <!-- State B: Revealed character-select hero stage + 4-axis radar & breakdown -->
            <div v-else key="revealed" class="flex-1">
                <div class="p-6 md:p-7 space-y-5">
                    <!-- Unified open character-select hero stage -->
                    <div class="relative rounded-2xl border border-(--clan)/25 bg-linear-to-br from-(--clan)/14 via-(--clan)/4 to-transparent p-5 md:p-6 overflow-hidden">
                        <!-- Subtle oversized background code watermark -->
                        <span
                            aria-hidden="true"
                            class="pointer-events-none select-none absolute -top-3 left-4 font-mono text-7xl md:text-8xl font-black tracking-widest text-(--clan)/7 leading-none"
                        >
                            {{ copy.code }}
                        </span>

                        <!-- Mobile top bar: personal badge + share poster CTA -->
                        <div class="relative flex items-center justify-between gap-3 mb-3 md:hidden">
                            <span class="font-mono text-xs font-bold text-(--clan)">
                                {{ t('cyberatlas.stage.myArchetypeBadge') }}
                            </span>
                            <Button
                                variant="action"
                                size="sm"
                                class="reveal-step-1 cursor-pointer shrink-0"
                                data-page-focus
                                @click="$emit('open-poster')"
                            >
                                <Share2 class="size-4" />
                                {{ t('cyberatlas.stage.sharePoster') }}
                            </Button>
                        </div>

                        <!-- 12-column hero split: open full-body spotlight on the left, dossier on the right -->
                        <div class="relative grid grid-cols-1 md:grid-cols-12 gap-5 md:gap-6 items-center">
                            <!-- Left hero spotlight column -->
                            <div class="md:col-span-5 flex items-center justify-center">
                                <div class="reveal-totem-wrap relative flex items-center justify-center py-1">
                                    <ArchetypeTotem
                                        :code="copy.code"
                                        :size="300"
                                        :label="copy.label"
                                        animated
                                        class="max-w-full h-auto"
                                    />
                                </div>
                            </div>

                            <!-- Right hero dossier column -->
                            <div class="md:col-span-7 min-w-0 flex flex-col justify-center gap-3.5">
                                <!-- Desktop top header bar -->
                                <div class="flex items-center justify-between gap-4 max-md:hidden">
                                    <span class="font-mono text-sm font-bold text-(--clan)">
                                        {{ t('cyberatlas.stage.myArchetypeBadge') }}
                                    </span>
                                    <Button
                                        variant="action"
                                        size="sm"
                                        class="reveal-step-1 cursor-pointer shrink-0"
                                        data-page-focus
                                        @click="$emit('open-poster')"
                                    >
                                        <Share2 class="size-4" />
                                        {{ t('cyberatlas.stage.sharePoster') }}
                                    </Button>
                                </div>

                                <ArchetypeIdentity
                                    :copy="copy"
                                    :heading-level="2"
                                    body-class="reveal-step-1 gap-1.5 max-md:items-center max-md:text-center"
                                    code-class="text-3xl md:text-4xl"
                                    heading-class="text-2xl md:text-3xl"
                                />

                                <!-- Rarity from the archetype tally, when known -->
                                <p v-if="rarityLabel" class="reveal-step-1 text-xs text-muted-foreground m-0 max-md:text-center">
                                    {{ rarityLabel }}
                                </p>

                                <ArchetypeProfile
                                    :copy="copy"
                                    quote-class="reveal-step-2 py-2.5 m-0"
                                    portrait-class="reveal-step-2 m-0 my-0"
                                    traits-class="reveal-step-2 m-0 p-0 list-none max-md:justify-center"
                                    trait-variant="outline"
                                    trait-badge-class="border-(--clan)/40 bg-[color-mix(in_oklab,var(--clan)_16%,var(--card))] text-[color-mix(in_oklab,var(--clan)_32%,var(--foreground))] font-medium"
                                />
                            </div>
                        </div>
                    </div>

                    <!-- Four-axis radar chart + detailed breakdown with matched signal tags -->
                    <div class="reveal-step-3 space-y-3">
                        <h3 class="text-xs font-medium text-muted-foreground mb-2">
                            {{ t('cyberatlas.atlasDialog.codeBreakdown') }}
                        </h3>

                        <div class="grid grid-cols-1 md:grid-cols-5 gap-3 items-stretch">
                            <ArchetypeRadarChart :evaluation="evaluation" class="md:col-span-2" />

                            <div class="grid grid-cols-1 md:col-span-3 gap-3">
                                <div v-for="axis in evaluation.axisList" :key="axis.key"
                                    class="rounded-lg border bg-muted/25 p-3.5 space-y-2.5">
                                    <!-- Axis name + letter / pole / percentage -->
                                    <div class="flex items-center justify-between gap-2">
                                        <span class="text-xs font-medium text-muted-foreground">
                                            {{ t(`cyberatlas.axes.${axis.key}.name`) }}
                                        </span>
                                        <span class="text-xs font-medium text-foreground">
                                            <span class="font-mono font-bold text-(--clan)">{{ axis.letter }}</span>
                                            · {{ t(`cyberatlas.axes.${axis.key}.${axis.isHigh ? 'high' : 'low'}`) }}
                                            <span class="font-mono text-muted-foreground tabular-nums">{{
                                                t('cyberatlas.format.percent', { pct: axis.pct }) }}</span>
                                        </span>
                                    </div>

                                    <!-- Compact bipolar spectrum bar -->
                                    <div class="flex items-center gap-2">
                                        <span class="font-mono text-[11px] shrink-0"
                                            :class="!axis.isHigh ? 'font-semibold text-foreground' : 'text-muted-foreground'">
                                            {{ axis.low }}
                                        </span>
                                        <ArchetypeSpectrumBar
                                            :axis="axis"
                                            :from="copy.palette.primary"
                                            :to="copy.palette.secondary"
                                            track-class="flex-1 bg-muted"
                                            tick-class="bg-border"
                                            dot-class="border-card shadow-xs bg-(--clan)"
                                            animated
                                        />
                                        <span class="font-mono text-[11px] shrink-0"
                                            :class="axis.isHigh ? 'font-semibold text-foreground' : 'text-muted-foreground'">
                                            {{ axis.high }}
                                        </span>
                                    </div>

                                    <!-- Axis summary -->
                                    <p class="text-xs text-foreground/90 leading-relaxed m-0">
                                        {{ t(`cyberatlas.axes.${axis.key}.${axis.isHigh ? 'highSummary' : 'lowSummary'}`) }}
                                    </p>

                                    <!-- Matched signal tags -->
                                    <ul v-if="axis.signals?.length" role="list"
                                        class="flex flex-wrap gap-1.5 pt-0.5 m-0 p-0 list-none">
                                        <li v-for="sig in axis.signals" :key="sig">
                                            <Badge variant="outline"
                                                class="px-2 py-0.5 text-[11px] font-normal text-muted-foreground bg-background/60">
                                                {{ t(`cyberatlas.signals.${sig}`) }}
                                            </Badge>
                                        </li>
                                    </ul>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Mobile bottom-right share poster CTA -->
                    <div class="reveal-step-3 flex justify-end pt-1 md:hidden">
                        <Button variant="action" size="sm" class="cursor-pointer" @click="$emit('open-poster')">
                            <Share2 class="size-4" />
                            {{ t('cyberatlas.stage.sharePoster') }}
                        </Button>
                    </div>
                </div>
            </div>
        </Transition>
    </div>
</template>

<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { CYBER_ARCHETYPES, clanOf } from '@/data/cyber-atlas.js';
import { clanCssVars } from '@/utils/features/cyber-atlas/css-vars.js';
import { archetypeCopy } from '@/utils/features/cyber-atlas/archetype-copy.js';
import {
    ENSEMBLE_TIERS_DESKTOP,
    ENSEMBLE_TIERS_MOBILE,
    matchesCollectedLetters,
} from '@/utils/features/cyber-atlas/totems.js';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Share2, Sparkles } from '@lucide/vue';
import ArchetypeIdentity from './ArchetypeIdentity.vue';
import ArchetypeProfile from './ArchetypeProfile.vue';
import ArchetypeRadarChart from './ArchetypeRadarChart.vue';
import ArchetypeSpectrumBar from './ArchetypeSpectrumBar.vue';
import ArchetypeTotem from './ArchetypeTotem.vue';

const props = defineProps({
    evaluation: { type: Object, default: null },
    collectedLetters: { type: Array, default: () => [] },
    unlockedCount: { type: Number, default: 0 },
    // Formatted rarity of the revealed archetype; empty hides it.
    rarityLabel: { type: String, default: '' },
});

defineEmits(['open-poster']);

const { t } = useI18n();

const clanUnlocked = computed(() => (
    Boolean(props.collectedLetters[0]?.unlocked && props.collectedLetters[1]?.unlocked)
));

const previewClanId = computed(() => {
    if (clanUnlocked.value) {
        return `${props.collectedLetters[0].letter}${props.collectedLetters[1].letter}`;
    }
    return 'RS';
});

const copy = computed(() => archetypeCopy(props.evaluation, t));

const clanVars = computed(() => clanCssVars(
    clanOf(props.evaluation?.clan ?? previewClanId.value).palette,
));

const candidateSet = computed(() => new Set(
    CYBER_ARCHETYPES
        .filter((item) => matchesCollectedLetters(item.code, props.collectedLetters))
        .map((item) => item.code),
));

const desktopSlotWidthClass = (tierIdx) => {
    if (tierIdx === 0) return 'w-[23.5%] -mx-[2.1%]';
    if (tierIdx === 1) return 'w-[23.5%] -mx-[2.4%]';
    return 'w-[24.5%] -mx-[2.3%]';
};

const TIER_Z_CLASSES = ['z-10', 'z-20', 'z-30', 'z-40'];

const memberStateClass = (code, tierIdx) => {
    const baseZ = TIER_Z_CLASSES[tierIdx] ?? 'z-10';
    return candidateSet.value.has(code)
        ? `${baseZ} opacity-100`
        : `${baseZ} opacity-18 grayscale saturate-0 scale-95`;
};

const slotClass = (slot) => {
    if (!slot.unlocked) return 'border-dashed bg-muted/30 text-muted-foreground';
    return clanUnlocked.value
        ? 'border-(--clan) bg-(--clan)/12 text-(--clan)'
        : 'border-primary/40 bg-primary/10 text-foreground';
};
</script>

<style scoped>
/* Unclipped full-width bust fade on 4:5 (height = 1.25 * width) character sprites. */
.ensemble-bust {
    margin-bottom: -47.5%;
    -webkit-mask-image: linear-gradient(to bottom, #000 0%, #000 46%, transparent 62%);
    mask-image: linear-gradient(to bottom, #000 0%, #000 46%, transparent 62%);
}

@media (prefers-reduced-motion: no-preference) {
    .archetype-stage-leave-active {
        transition: opacity 200ms cubic-bezier(0.4, 0, 1, 1),
            transform 200ms cubic-bezier(0.4, 0, 1, 1);
    }

    .archetype-stage-leave-to {
        opacity: 0;
        transform: scale(0.96);
    }

    .archetype-stage-enter-active {
        transition: opacity 220ms ease-out;
    }

    .archetype-stage-enter-from {
        opacity: 0;
    }

    .reveal-totem-wrap {
        animation: archetype-totem-pop 520ms cubic-bezier(0.16, 1, 0.3, 1) both;
    }

    .reveal-totem-wrap::after {
        content: '';
        position: absolute;
        inset: -12px;
        border-radius: 9999px;
        border: none;
        background: radial-gradient(circle,
                color-mix(in srgb, var(--clan, currentColor) 28%, transparent) 0%,
                transparent 70%);
        pointer-events: none;
        animation: archetype-aura-ring 700ms ease-out both;
    }

    /* Step classes also land inside ArchetypeIdentity / ArchetypeProfile. */
    :deep(.reveal-step-1) {
        animation: archetype-step-rise 440ms cubic-bezier(0.22, 1, 0.36, 1) 70ms both;
    }

    :deep(.reveal-step-2) {
        animation: archetype-step-rise 460ms cubic-bezier(0.22, 1, 0.36, 1) 150ms both;
    }

    .reveal-step-3 {
        animation: archetype-step-rise-lg 500ms cubic-bezier(0.22, 1, 0.36, 1) 230ms both;
    }
}

@media (prefers-reduced-motion: reduce) {
    .archetype-stage-enter-active,
    .archetype-stage-leave-active {
        transition: opacity 160ms ease;
    }

    .archetype-stage-enter-from,
    .archetype-stage-leave-to {
        opacity: 0;
    }
}

@keyframes archetype-totem-pop {
    from {
        opacity: 0;
        transform: scale(0.76) translateY(10px);
    }

    to {
        opacity: 1;
        transform: scale(1) translateY(0);
    }
}

@keyframes archetype-aura-ring {
    from {
        opacity: 0.55;
        transform: scale(0.75);
    }

    to {
        opacity: 0;
        transform: scale(1.32);
    }
}

@keyframes archetype-step-rise {
    from {
        opacity: 0;
        transform: translateY(12px);
    }

    to {
        opacity: 1;
        transform: translateY(0);
    }
}

@keyframes archetype-step-rise-lg {
    from {
        opacity: 0;
        transform: translateY(14px);
    }

    to {
        opacity: 1;
        transform: translateY(0);
    }
}
</style>
