<!--
  Archetype identity header shared by the main stage and the atlas entry: the
  four-letter code as a clan-coloured wordmark, name heading and clan badge
  (plus any badges in the `badges` slot). Colours come from the `--clan`
  property an ancestor sets; each call site passes its own spacing and size
  classes.
-->

<template>
    <div class="min-w-0 flex flex-col items-start justify-start" :class="bodyClass">
        <!-- Clan colour pulled toward the foreground so it holds contrast in both themes -->
        <p
            class="font-mono font-black leading-none tracking-[0.2em] m-0 text-[color-mix(in_oklab,var(--clan)_70%,var(--foreground))]"
            :class="codeClass"
        >
            {{ copy.code }}
        </p>

        <component
            :is="`h${headingLevel}`"
            class="font-bold tracking-tight text-foreground leading-snug m-0"
            :class="headingClass"
        >
            {{ copy.name }}
        </component>

        <div class="flex flex-wrap items-center gap-1.5">
            <Badge variant="outline">{{ copy.clanName }}</Badge>
            <slot name="badges" />
        </div>
    </div>
</template>

<script setup>
import { Badge } from '@/components/ui/badge';

defineProps({
    // A `archetypeCopy()` result.
    copy: { type: Object, required: true },
    headingLevel: { type: Number, default: 2, validator: (level) => level >= 1 && level <= 6 },
    bodyClass: { type: [String, Array, Object], default: undefined },
    codeClass: { type: [String, Array, Object], default: undefined },
    headingClass: { type: [String, Array, Object], default: undefined },
});
</script>
