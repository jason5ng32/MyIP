<!--
  Field-Guide Entry dialog for browsing any of the 16 Cyber Archetype in a
  two-column character archive without overwriting the visitor's own measured
  result on the main stage. Open while `code` names an archetype; the last one
  stays rendered through the closing animation. The clan colour is bound once
  as `--clan`.
-->

<template>
    <Dialog :open="open" @update:open="setOpen">
        <DialogContent :title="dialogTitle" class="sm:max-w-2xl max-h-[90dvh] overflow-y-auto">
            <DialogHeader :icon="BookOpen" :title="t('cyberatlas.atlasDialog.title')" />

            <div v-if="shown" class="space-y-4" :style="clanVars">
                <!-- Two-column game character archive -->
                <div class="grid grid-cols-1 sm:grid-cols-12 gap-5 items-stretch">
                    <!-- Left column: tall spotlight character showcase -->
                    <div
                        class="sm:col-span-5 relative flex flex-col items-center justify-center rounded-2xl border border-(--clan)/30 bg-linear-to-b from-(--clan)/15 via-(--clan)/5 to-transparent px-4 py-4 overflow-hidden"
                    >
                        <span
                            aria-hidden="true"
                            class="pointer-events-none select-none absolute top-2 left-3 font-mono text-4xl font-black tracking-widest text-(--clan)/10 leading-none"
                        >
                            {{ copy.code }}
                        </span>
                        <Badge
                            v-if="shown.code === measuredCode"
                            variant="secondary"
                            class="absolute top-2.5 right-2.5 z-10 text-[10px]"
                        >
                            {{ t('cyberatlas.atlasDialog.mineBadge') }}
                        </Badge>
                        <ArchetypeTotem
                            :code="copy.code"
                            :size="260"
                            :label="copy.label"
                            animated
                            class="max-w-full h-auto"
                        />
                    </div>

                    <!-- Right column: archetype dossier and four-axis makeup -->
                    <div class="sm:col-span-7 min-w-0 flex flex-col justify-between gap-3.5">
                        <ArchetypeIdentity
                            :copy="copy"
                            :heading-level="3"
                            body-class="gap-1.5"
                            code-class="text-3xl"
                            heading-class="text-2xl"
                        />

                        <ArchetypeProfile
                            :copy="copy"
                            quote-class="py-2 m-0"
                            portrait-class="m-0"
                            traits-class="m-0 p-0 list-none"
                        />

                        <!-- Four-axis letter makeup (no personal percentages) -->
                        <div class="space-y-2 pt-1">
                            <p class="text-xs font-medium text-muted-foreground mb-2">
                                {{ t('cyberatlas.atlasDialog.codeBreakdown') }}
                            </p>
                            <div class="grid grid-cols-2 gap-2">
                                <div
                                    v-for="axis in axisBreakdown"
                                    :key="axis.key"
                                    class="flex items-center justify-between gap-2 rounded-lg border bg-muted/25 px-3 py-2 text-xs"
                                >
                                    <span class="text-muted-foreground">
                                        {{ t(`cyberatlas.axes.${axis.key}.name`) }}
                                    </span>
                                    <span class="font-medium text-foreground truncate">
                                        <span class="font-mono font-bold text-(--clan)">{{ axis.letter }}</span>
                                        · {{ t(`cyberatlas.axes.${axis.key}.${axis.isHigh ? 'high' : 'low'}`) }}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Previous / Next field-guide navigation -->
                <div class="flex items-center justify-between border-t pt-3">
                    <Button
                        variant="ghost"
                        size="sm"
                        class="cursor-pointer"
                        :aria-label="t('cyberatlas.atlasDialog.prevArchetype')"
                        @click="$emit('step', -1)"
                    >
                        <ChevronLeft class="size-4" />
                    </Button>

                    <span class="text-xs font-mono text-muted-foreground tabular-nums">
                        {{ archetypeIndex + 1 }} / {{ CYBER_ARCHETYPES.length }}
                    </span>

                    <Button
                        variant="ghost"
                        size="sm"
                        class="cursor-pointer"
                        :aria-label="t('cyberatlas.atlasDialog.nextArchetype')"
                        @click="$emit('step', 1)"
                    >
                        <ChevronRight class="size-4" />
                    </Button>
                </div>
            </div>
        </DialogContent>
    </Dialog>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { ATLAS_AXES, CYBER_ARCHETYPES, findArchetype } from '@/data/cyber-atlas.js';
import { clanCssVars } from '@/utils/features/cyber-atlas/css-vars.js';
import { archetypeCopy } from '@/utils/features/cyber-atlas/archetype-copy.js';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader } from '@/components/ui/dialog';
import { BookOpen, ChevronLeft, ChevronRight } from '@lucide/vue';
import ArchetypeIdentity from './ArchetypeIdentity.vue';
import ArchetypeProfile from './ArchetypeProfile.vue';
import ArchetypeTotem from './ArchetypeTotem.vue';

const props = defineProps({
    code: { type: String, default: '' },
    measuredCode: { type: String, default: '' },
});

const emit = defineEmits(['close', 'step']);

const { t } = useI18n();

const archetype = computed(() => findArchetype(props.code) ?? null);
const open = computed(() => Boolean(archetype.value));

// Last archetype shown, kept while the dialog animates closed.
const shown = ref(archetype.value);
watch(archetype, (next) => {
    if (next) shown.value = next;
});

const copy = computed(() => archetypeCopy(shown.value, t));
const clanVars = computed(() => clanCssVars(copy.value.palette));
const archetypeIndex = computed(() => CYBER_ARCHETYPES.findIndex((item) => item.code === shown.value?.code));
const dialogTitle = computed(() => (shown.value
    ? `${t('cyberatlas.atlasDialog.title')} — ${copy.value.label}`
    : t('cyberatlas.atlasDialog.title')));

const axisBreakdown = computed(() => (shown.value
    ? ATLAS_AXES.map((axis) => {
        const letter = shown.value.letters[axis.key];
        return {
            key: axis.key,
            letter,
            isHigh: letter === axis.high,
        };
    })
    : []));

const setOpen = (next) => {
    if (!next) emit('close');
};
</script>
