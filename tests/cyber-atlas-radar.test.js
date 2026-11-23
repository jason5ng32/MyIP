// Unit tests for the pure Cyber Archetype 4-axis radar chart configuration
// builder and the shared `withAlpha` clan colour helper.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ATLAS_CLANS, withAlpha } from '../frontend/data/cyber-atlas.js';
import { buildArchetypeRadarConfig } from '../frontend/utils/features/cyber-atlas/radar-chart.js';

const SAMPLE_AXES = [
    { key: 'route', letter: 'R', pct: 84, score: 84, isHigh: true },
    { key: 'stance', letter: 'S', pct: 71, score: 71, isHigh: true },
    { key: 'rig', letter: 'L', pct: 63, score: 37, isHigh: false },
    { key: 'craft', letter: 'T', pct: 92, score: 92, isHigh: true },
];

// Token values as the component resolves them (oklch, passed through).
const LIGHT = { border: 'oklch(0.922 0 0)', foreground: 'oklch(0.145 0 0)', card: 'oklch(1 0 0)' };
const DARK = { border: 'oklch(1 0 0 / 0.1)', foreground: 'oklch(0.985 0 0)', card: 'oklch(0.205 0 0)' };

const POLES = { route: 'Roaming', stance: 'Shielded', rig: 'Lightweight', craft: 'Tinkerer' };
const NAMES = { route: 'Route', stance: 'Stance', rig: 'Rig', craft: 'Craft' };
const FORMATTERS = {
    formatAxisLabel: (axis) => [`${NAMES[axis.key]} · ${axis.letter}`, `${POLES[axis.key]} ${axis.pct}%`],
    formatPoleName: (axis) => POLES[axis.key],
};

const build = (opts) => buildArchetypeRadarConfig({ axisList: SAMPLE_AXES, colors: LIGHT, ...FORMATTERS, ...opts });

describe('cyber-atlas withAlpha', () => {
    it('turns #rrggbb + alpha into rgba(), keeping the 8-bit alpha the old hex suffixes carried', () => {
        assert.equal(withAlpha('#8b5cf6', 0.12), 'rgba(139, 92, 246, 0.12)');
        assert.equal(withAlpha('#06b6d4', 0.3), 'rgba(6, 182, 212, 0.3)');
        assert.equal(withAlpha('#ffffff', 1 / 3), 'rgba(255, 255, 255, 0.333)');
        // radar fill 30, poster glows 38 / 1e, poster frames 55 / 40.
        for (const [alpha, byte] of [[0.19, 0x30], [0.22, 0x38], [0.118, 0x1e], [0.333, 0x55], [0.25, 0x40]]) {
            assert.equal(Math.round(alpha * 255), byte, String(alpha));
        }
    });
});

describe('cyber-atlas radar chart config', () => {
    it('builds clan-colored datasets, 0-100 radial scale, and a 50% midpoint reference polygon for all 4 clans', () => {
        for (const clanId of ['RS', 'RO', 'NS', 'NO']) {
            const palette = ATLAS_CLANS[clanId].palette;
            const config = build({ clan: clanId, reducedMotion: false });

            assert.equal(config.type, 'radar');
            assert.equal(config.data.datasets.length, 2);

            const [primary, reference] = config.data.datasets;
            assert.deepEqual(primary.data, [84, 71, 63, 92]);
            assert.equal(primary.borderColor, palette.primary);
            assert.equal(primary.backgroundColor, withAlpha(palette.primary, 0.19));
            assert.equal(primary.pointBackgroundColor, palette.primary);
            assert.equal(primary.pointBorderColor, LIGHT.card);
            assert.equal(primary.borderWidth, 2.25);

            assert.deepEqual(reference.data, [50, 50, 50, 50]);
            assert.deepEqual(reference.borderDash, [4, 4]);
            assert.equal(reference.borderWidth, 1);
            assert.equal(reference.pointRadius, 0);
            assert.equal(reference.fill, false);

            assert.equal(config.options.scales.r.min, 0);
            assert.equal(config.options.scales.r.max, 100);
            assert.equal(config.options.scales.r.beginAtZero, true);
            assert.equal(config.options.scales.r.ticks.stepSize, 25);
            assert.equal(config.options.scales.r.ticks.display, false);
            assert.equal(config.options.plugins.legend.display, false);
        }
    });

    it('takes every neutral from the caller-resolved site tokens, the clan colour staying the only accent', () => {
        for (const colors of [LIGHT, DARK]) {
            const config = build({ clan: 'RO', colors });
            const [primary, reference] = config.data.datasets;
            const { r } = config.options.scales;
            assert.equal(primary.pointBorderColor, colors.card);
            assert.equal(reference.borderColor, colors.border);
            assert.equal(r.grid.color, colors.border);
            assert.equal(r.angleLines.color, colors.border);
            assert.equal(r.pointLabels.color, colors.foreground);
            assert.equal(primary.borderColor, ATLAS_CLANS.RO.palette.primary);
        }
    });

    it('falls back to the RS clan for an unknown clan id', () => {
        const config = build({ clan: 'XX' });
        assert.equal(config.data.datasets[0].borderColor, ATLAS_CLANS.RS.palette.primary);
    });

    it('respects reducedMotion by disabling Chart.js animation duration', () => {
        const animated = build({ clan: 'NS', reducedMotion: false });
        const still = build({ clan: 'NS', reducedMotion: true });

        assert.equal(animated.options.animation.duration, 680);
        assert.equal(animated.options.animation.easing, 'easeOutQuart');
        assert.equal(still.options.animation.duration, 0);
    });

    it('formats multi-line axis labels and filters tooltips to the primary dataset only', () => {
        const config = build({ clan: 'NO' });

        assert.deepEqual(config.data.labels, [
            ['Route · R', 'Roaming 84%'],
            ['Stance · S', 'Shielded 71%'],
            ['Rig · L', 'Lightweight 63%'],
            ['Craft · T', 'Tinkerer 92%'],
        ]);

        const { tooltip } = config.options.plugins;
        assert.equal(tooltip.filter({ datasetIndex: 0 }), true);
        assert.equal(tooltip.filter({ datasetIndex: 1 }), false);
        assert.equal(tooltip.callbacks.title([{ dataIndex: 2 }]), 'Rig · L');
        assert.equal(tooltip.callbacks.label({ dataIndex: 2 }), 'Lightweight (L): 63%');
    });
});
