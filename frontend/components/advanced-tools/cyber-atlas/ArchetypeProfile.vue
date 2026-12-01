<!--
  Archetype profile shared by the main stage and the atlas entry: the quoted
  soul line, the portrait paragraph and the three trait pills. Renders three
  sibling roots so the parent's vertical rhythm spaces them as before; the
  quote's accent rule reads `--clan` from an ancestor.
-->

<template>
    <blockquote
        class="rounded-r-lg border-l-2 border-l-(--clan) bg-muted/30 px-3.5 text-sm italic text-muted-foreground leading-relaxed"
        :class="quoteClass"
    >
        {{ copy.quoted }}
    </blockquote>

    <p class="text-sm text-foreground/90 leading-relaxed my-2" :class="portraitClass">
        {{ copy.portrait }}
    </p>

    <ul role="list" class="flex flex-wrap gap-1.5" :class="traitsClass">
        <li v-for="trait in copy.traits" :key="trait">
            <Badge :variant="traitVariant" class="font-normal" :class="traitBadgeClass">
                {{ trait }}
            </Badge>
        </li>
    </ul>
</template>

<script setup>
import { Badge } from '@/components/ui/badge';

defineProps({
    // A `archetypeCopy()` result.
    copy: { type: Object, required: true },
    quoteClass: { type: [String, Array, Object], default: undefined },
    portraitClass: { type: [String, Array, Object], default: undefined },
    traitsClass: { type: [String, Array, Object], default: undefined },
    traitVariant: { type: String, default: 'secondary' },
    traitBadgeClass: { type: [String, Array, Object], default: undefined },
});
</script>
