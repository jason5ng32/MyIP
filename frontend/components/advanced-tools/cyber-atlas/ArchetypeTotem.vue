<!--
  One archetype's transparent 4:5 WebP illustration, sized by height. It never
  clips itself; a caller's frame does.
-->

<template>
    <img
        class="archetype-totem object-contain shrink-0 select-none"
        :class="{ 'is-animated': animated }"
        :src="src"
        :width="imgWidth"
        :height="size"
        :loading="eager ? 'eager' : 'lazy'"
        decoding="async"
        draggable="false"
        v-bind="a11yAttrs"
    />
</template>

<script setup>
import { computed } from 'vue';
import {
    TOTEM_ASPECT,
    archetypeTotemSrc,
} from '@/utils/features/cyber-atlas/totems.js';

const props = defineProps({
    code: { type: String, default: '' },
    // Rendered height in px; width scales by the 4:5 character aspect ratio.
    size: { type: Number, default: 180 },
    decorative: { type: Boolean, default: false },
    label: { type: String, default: '' },
    animated: { type: Boolean, default: false },
    eager: { type: Boolean, default: false },
});

const imgWidth = computed(() => Math.round(props.size * TOTEM_ASPECT));

const src = computed(() => archetypeTotemSrc(props.code));

const a11yAttrs = computed(() => (props.decorative
    ? { alt: '', 'aria-hidden': 'true' }
    : { alt: props.label || props.code }));
</script>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
    .archetype-totem.is-animated {
        animation: totem-float 5s ease-in-out infinite;
    }
}

@keyframes totem-float {
    0%,
    100% {
        transform: translateY(3px);
    }

    50% {
        transform: translateY(-3px);
    }
}
</style>
