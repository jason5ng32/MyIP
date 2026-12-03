// Spec for common/flag-icon-subset.js, run against the real circle-flags
// collection: the icons the app renders stay, regional and other flags go,
// and every kept alias still resolves.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createRequire } from 'node:module';

import { subsetFlagIcons, FLAG_ICON_EXTRAS } from '../common/flag-icon-subset.js';

const collection = createRequire(import.meta.url)('@iconify-json/circle-flags/icons.json');
const subset = subsetFlagIcons(collection);
const has = (name) => name in subset.icons || name in (subset.aliases ?? {});

describe('subsetFlagIcons — real circle-flags collection', () => {
    it('keeps the collection metadata', () => {
        for (const key of Object.keys(collection)) {
            if (key === 'icons' || key === 'aliases') continue;
            assert.deepEqual(subset[key], collection[key], `metadata "${key}" changed`);
        }
    });

    it('keeps country flags and the named extras', () => {
        for (const name of ['us', 'cn', 'gb', 'eu', 'tw', 'br', ...FLAG_ICON_EXTRAS]) {
            assert.ok(has(name), `"${name}" missing from the subset`);
        }
    });

    it('keeps every two-letter icon and alias of the collection', () => {
        const names = [...Object.keys(collection.icons), ...Object.keys(collection.aliases ?? {})];
        for (const name of names.filter((n) => /^[a-z]{2}$/.test(n))) assert.ok(has(name), name);
    });

    it('drops regional and other flags', () => {
        for (const name of ['au-nsw', 'es-ct', 'afar', 'checkered']) {
            assert.ok(name in collection.icons || name in (collection.aliases ?? {}), `fixture "${name}" left the collection`);
            assert.ok(!has(name), `"${name}" should not be in the subset`);
        }
        const extra = Object.keys(subset.icons)
            .filter((n) => !/^[a-z]{2}$/.test(n) && !FLAG_ICON_EXTRAS.includes(n));
        const parents = new Set(Object.values(subset.aliases ?? {}).map((a) => a.parent));
        for (const name of extra) assert.ok(parents.has(name), `"${name}" kept without an alias needing it`);
    });

    it('resolves every kept alias to a kept icon', () => {
        for (const [name, alias] of Object.entries(subset.aliases ?? {})) {
            let parent = alias.parent;
            const seen = new Set([name]);
            while (subset.aliases?.[parent] && !seen.has(parent)) {
                seen.add(parent);
                parent = subset.aliases[parent].parent;
            }
            assert.ok(parent in subset.icons, `alias "${name}" ends at "${parent}", not a kept icon`);
        }
    });

    it('is a fraction of the full collection', () => {
        assert.ok(Object.keys(subset.icons).length < Object.keys(collection.icons).length / 2);
    });
});

describe('subsetFlagIcons — shape', () => {
    it('follows alias chains and omits an empty alias map', () => {
        const fake = {
            prefix: 'x',
            width: 1,
            icons: { base: { body: 'b' }, 'zz-sub': { body: 's' }, ab: { body: 'a' } },
            aliases: { cd: { parent: 'mid' }, mid: { parent: 'base' }, 'no-no': { parent: 'zz-sub' } },
        };
        const out = subsetFlagIcons(fake, []);
        assert.deepEqual(Object.keys(out.icons).sort(), ['ab', 'base']);
        assert.deepEqual(Object.keys(out.aliases).sort(), ['cd', 'mid']);
        assert.equal(out.prefix, 'x');
        assert.equal('aliases' in subsetFlagIcons({ prefix: 'x', icons: { ab: {} } }), false);
    });
});
