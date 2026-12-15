<!--
  Left 4-step sequential trait check rail for Cyber Archetype Atlas.
  Guides the visitor through unlocking each of the four axes (Route,
  Stance, Rig, Craft) one by one; completing Step 4 automatically reveals the
  visitor's archetype on the right stage.
-->

<template>
    <section class="jn-card rounded-xl border bg-card p-4 space-y-3.5">
        <!-- Rail header -->
        <div class="space-y-1">
            <div class="flex items-center justify-between gap-2">
                <h2 class="text-base font-semibold tracking-tight text-foreground m-0">
                    {{ t('cyberatlas.steps.title') }}
                </h2>
                <Badge variant="secondary" class="font-mono tabular-nums">
                    {{ unlockedCount }}/4
                </Badge>
            </div>
            <p class="text-xs leading-relaxed text-muted-foreground m-0">
                {{ t('cyberatlas.steps.subtitle') }}
            </p>
        </div>

        <!-- Ordered 4-axis checkpoints (fixed 3-row structure across all states) -->
        <ol role="list" class="space-y-2.5 m-0 p-0 list-none">
            <li
                v-for="item in steps"
                :key="item.key"
                :class="stepCardClass(item.status)"
            >
                <!-- Row 1: Step index + axis name + fixed pole letters -->
                <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2 min-w-0">
                        <span
                            class="flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold leading-none"
                            :class="item.status === 'locked'
                                ? 'border border-border bg-muted text-muted-foreground'
                                : 'bg-primary text-primary-foreground'"
                            aria-hidden="true"
                        >
                            {{ item.index }}
                        </span>
                        <span class="text-sm font-semibold text-foreground truncate">
                            {{ t(`cyberatlas.axes.${item.key}.name`) }}
                        </span>
                    </div>
                    <span class="shrink-0 font-mono text-[11px] font-medium text-muted-foreground">
                        {{ item.low }} / {{ item.high }}
                    </span>
                </div>

                <!-- Row 2: Axis question (constant across locked, active, and unlocked) -->
                <p class="text-xs leading-relaxed text-muted-foreground mb-2">
                    {{ t(`cyberatlas.axes.${item.key}.question`) }}
                </p>

                <!-- Row 3: Action button, else a plain status row (the only element whose state updates) -->
                <Button
                    v-if="item.status === 'active'"
                    variant="action"
                    size="sm"
                    class="w-full cursor-pointer"
                    data-page-focus
                    :disabled="item.running"
                    @click="$emit('check-step', item.key)"
                >
                    <Spinner v-if="item.running" />
                    <Play v-else class="size-3.5" />
                    {{ item.running
                        ? t('cyberatlas.steps.checking')
                        : (item.needsHomeChecks
                            ? t('cyberatlas.steps.checkWithHomeButton')
                            : t('cyberatlas.steps.checkButton', { step: item.index })) }}
                </Button>

                <div
                    v-else-if="item.status === 'unlocked' && item.result"
                    :class="STATUS_ROW_CLASS"
                >
                    <CircleCheck class="size-4 shrink-0 text-success" aria-hidden="true" />
                    {{ t('cyberatlas.steps.checkedButton', { letter: item.result.letter }) }}
                </div>

                <div v-else :class="[STATUS_ROW_CLASS, 'opacity-50']">
                    {{ t('cyberatlas.steps.lockedHint', { prev: item.index - 1 }) }}
                </div>
            </li>
        </ol>
    </section>
</template>

<script setup>
import { useI18n } from 'vue-i18n';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { CircleCheck, Play } from '@lucide/vue';

defineProps({
    steps: { type: Array, required: true },
    unlockedCount: { type: Number, default: 0 },
});

defineEmits(['check-step']);

const { t } = useI18n();

// Status rows keep the sm outline Button's box (h-8, input border, text-xs)
// without being a control.
const STATUS_ROW_CLASS = 'flex h-8 w-full items-center justify-center gap-2 whitespace-nowrap rounded-md border border-input bg-background px-3 text-xs font-medium';

const stepCardClass = (status) => {
    if (status === 'active') {
        return 'rounded-lg border border-primary/40 bg-background p-3 space-y-2.5';
    }
    if (status === 'unlocked') {
        return 'rounded-lg border bg-muted/20 p-3 space-y-2.5';
    }
    return 'rounded-lg border bg-muted/15 p-3 space-y-2.5 opacity-75';
};
</script>
