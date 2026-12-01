<!--
  Bipolar position bar for one axis on the main stage, drawn like the share
  poster's: a thin track, a centre tick and a dot at the score (0 = low pole,
  100 = high pole), no fill. Colours arrive as classes (track, tick, dot).
-->

<template>
    <div class="relative h-1 rounded-full" :class="trackClass" aria-hidden="true">
        <span class="absolute inset-y-0 left-1/2 w-px -translate-x-1/2" :class="tickClass" />
        <span
            class="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full"
            :class="[dotClass, { 'spectrum-motion': animated }]"
            :style="{ left: `${axis.score}%` }"
        />
    </div>
</template>

<script setup>
defineProps({
    axis: { type: Object, required: true },
    trackClass: { type: [String, Array, Object], default: undefined },
    tickClass: { type: [String, Array, Object], default: undefined },
    dotClass: { type: [String, Array, Object], default: undefined },
    // Ease the dot's position changes.
    animated: { type: Boolean, default: false },
});
</script>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
    .spectrum-motion {
        transition: left 500ms cubic-bezier(0.22, 1, 0.36, 1);
    }
}
</style>
