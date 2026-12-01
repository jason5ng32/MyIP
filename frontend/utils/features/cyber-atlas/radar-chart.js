// Pure Chart.js configuration builder for the Cyber Archetype Atlas
// 4-axis radar chart. Keeps clan accent styling, the 50% neutral reference
// ring and reduced-motion settings testable outside Vue; theme neutrals come
// in resolved by the caller (`colors`).

import { clanOf, withAlpha } from '../../../data/cyber-atlas.js';

const NEUTRAL_MIDPOINT = 50;

const clampPct = (value) => Math.max(0, Math.min(100, Math.round(Number(value) || 0)));

/**
 * Build a Chart.js radar configuration for the four axes.
 * Plots each axis's winning-pole expression percentage (0-100) alongside a
 * subtle 50% neutral-midpoint reference polygon. `colors` holds the site's
 * `--border` / `--foreground` / `--card` values; `formatAxisLabel` returns
 * `[title, subtitle]`, `formatPoleName` the winning pole's name.
 */
export const buildArchetypeRadarConfig = ({
    axisList = [],
    clan = 'RS',
    colors: { border, foreground, card } = {},
    reducedMotion = false,
    formatAxisLabel,
    formatPoleName,
} = {}) => {
    const { palette } = clanOf(clan);
    const axes = Array.isArray(axisList) ? axisList : [];
    const values = axes.map((axis) => clampPct(axis.pct));
    const labels = axes.map((axis) => formatAxisLabel(axis));

    return {
        type: 'radar',
        data: {
            labels,
            datasets: [
                {
                    data: values,
                    borderColor: palette.primary,
                    backgroundColor: withAlpha(palette.primary, 0.19),
                    borderWidth: 2.25,
                    pointBackgroundColor: palette.primary,
                    pointBorderColor: card,
                    pointBorderWidth: 2,
                    pointRadius: 4,
                    pointHoverRadius: 5.5,
                },
                {
                    data: axes.map(() => NEUTRAL_MIDPOINT),
                    borderColor: border,
                    backgroundColor: 'transparent',
                    borderDash: [4, 4],
                    borderWidth: 1,
                    pointRadius: 0,
                    pointHoverRadius: 0,
                    pointHitRadius: 0,
                    fill: false,
                },
            ],
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            aspectRatio: 1,
            layout: {
                padding: 4,
            },
            animation: reducedMotion
                ? { duration: 0 }
                : { duration: 680, easing: 'easeOutQuart' },
            plugins: {
                legend: {
                    display: false,
                },
                tooltip: {
                    filter: (item) => item.datasetIndex === 0,
                    callbacks: {
                        title: (items) => {
                            const idx = items?.[0]?.dataIndex;
                            const label = labels[idx];
                            if (Array.isArray(label)) return String(label[0] ?? '');
                            return String(label ?? '');
                        },
                        label: (item) => {
                            const axis = axes[item.dataIndex];
                            if (!axis) return '';
                            return `${formatPoleName(axis)} (${axis.letter}): ${clampPct(axis.pct)}%`;
                        },
                    },
                },
            },
            scales: {
                r: {
                    min: 0,
                    max: 100,
                    beginAtZero: true,
                    ticks: {
                        stepSize: 25,
                        display: false,
                    },
                    grid: {
                        color: border,
                    },
                    angleLines: {
                        color: border,
                    },
                    pointLabels: {
                        color: foreground,
                        padding: 8,
                        font: {
                            size: 11,
                            weight: '600',
                        },
                    },
                },
            },
        },
    };
};
