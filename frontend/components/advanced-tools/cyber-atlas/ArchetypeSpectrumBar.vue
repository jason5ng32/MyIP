<!--
  Bipolar spectrum bar for one axis on the main stage (the share poster draws
  its own dot-only marker): a gradient fill from the centre tick toward the resolved pole
  and a dot at the score. Colours arrive as classes (track, tick, dot) and the
  two gradient stops; geometry from `spectrumGeometry` stays inline.
-->

<template>
    <div class="relative h-1.5 rounded-full" :class="trackClass">
        <div
            class="absolute top-0 bottom-0"
            :class="[axis.isHigh ? 'rounded-r-full' : 'rounded-l-full', { 'spectrum-motion': animated }]"
            :style="fillStyle"
        />
        <span class="absolute top-0 bottom-0 left-1/2 w-px -translate-x-1/2" :class="tickClass" aria-hidden="true" />
        <span
            class="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2"
            :class="[dotClass, { 'spectrum-motion': animated }]"
            :style="{ left: `${axis.score}%` }"
            aria-hidden="true"
        />
    </div>
</template>

<script setup>
import { computed } from 'vue';
import { spectrumGeometry } from '@/utils/features/cyber-atlas/spectrum.js';

const props = defineProps({
    axis: { type: Object, required: true },
    // Gradient stops, centre → pole.
    from: { type: String, required: true },
    to: { type: String, required: true },
    trackClass: { type: [String, Array, Object], default: undefined },
    tickClass: { type: [String, Array, Object], default: undefined },
    dotClass: { type: [String, Array, Object], default: undefined },
    // Ease width / position changes (the live stage; never the poster).
    animated: { type: Boolean, default: false },
});

const fillStyle = computed(() => {
    const { left, width, angle } = spectrumGeometry(props.axis);
    return {
        left: `${left}%`,
        width: `${width}%`,
        background: `linear-gradient(${angle}deg, ${props.from}, ${props.to})`,
    };
});
</script>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
    .spectrum-motion {
        transition: width 500ms cubic-bezier(0.22, 1, 0.36, 1),
            left 500ms cubic-bezier(0.22, 1, 0.36, 1);
    }
}
</style>
