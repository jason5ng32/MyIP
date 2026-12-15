<!--
  Four-axis Chart.js radar chart for the Cyber Archetype Atlas revealed
  stage. Dynamically loads Chart.js on demand, plots each axis's winning-pole
  expression percentage against a 50% neutral reference ring, and stays synced
  with theme and locale changes; neutrals are the site tokens read at build
  time, the clan colour the one accent.
-->

<template>
    <div class="rounded-lg border bg-muted/25 p-3.5 flex items-center justify-center">
        <div class="relative w-full max-w-90 aspect-square">
            <canvas
                ref="canvasRef"
                :aria-label="t('cyberatlas.atlasDialog.codeBreakdown')"
                role="img"
            />
        </div>
    </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useMainStore } from '@/store';
import { buildArchetypeRadarConfig } from '@/utils/features/cyber-atlas/radar-chart.js';
import { cssColor } from '@/utils/features/world-map-chart.js';
import { prefersReducedMotion } from '@/utils/emoji-motion.js';

let chartModulePromise = null;
const loadChart = () => (chartModulePromise ??= import('chart.js/auto'));

const props = defineProps({
    evaluation: { type: Object, required: true },
});

const { t, locale } = useI18n();
const store = useMainStore();

const canvasRef = ref(null);
let chartInstance = null;
let disposed = false;
let renderSeq = 0;

const buildConfig = ({ animate }) => buildArchetypeRadarConfig({
    axisList: props.evaluation?.axisList ?? [],
    clan: props.evaluation?.clan ?? 'RS',
    colors: {
        border: cssColor('--border', '#e5e7eb'),
        foreground: cssColor('--foreground', '#171717'),
        card: cssColor('--card', '#ffffff'),
    },
    reducedMotion: !animate || prefersReducedMotion(),
    formatAxisLabel: (axis) => [
        `${t(`cyberatlas.axes.${axis.key}.name`)} · ${axis.letter}`,
        `${t(`cyberatlas.axes.${axis.key}.${axis.isHigh ? 'high' : 'low'}`)} ${axis.pct}%`,
    ],
    formatPoleName: (axis) => t(`cyberatlas.axes.${axis.key}.${axis.isHigh ? 'high' : 'low'}`),
});

const syncChart = async ({ animate = true } = {}) => {
    if (!canvasRef.value || !props.evaluation?.axisList?.length) return;
    const seq = ++renderSeq;
    const mod = await loadChart();
    if (disposed || seq !== renderSeq || !canvasRef.value) return;

    const ChartCtor = mod.default ?? mod.Chart;
    const config = buildConfig({ animate });

    if (chartInstance) {
        chartInstance.data = config.data;
        chartInstance.options = config.options;
        chartInstance.update(animate && !prefersReducedMotion() ? undefined : 'none');
        return;
    }

    chartInstance = new ChartCtor(canvasRef.value, config);
};

onMounted(() => {
    syncChart({ animate: true });
});

watch(
    () => props.evaluation,
    () => {
        syncChart({ animate: true });
    },
);

watch(
    [() => store.isDarkMode, locale],
    () => {
        syncChart({ animate: false });
    },
);

onBeforeUnmount(() => {
    disposed = true;
    chartInstance?.destroy();
    chartInstance = null;
});
</script>
