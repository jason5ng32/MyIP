// Tests for frontend/data/acknowledgements.js — the grouped registry behind
// the Footer's Acknowledgement tab: group order and copy, item shape, and
// each name listed once.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ACKNOWLEDGEMENT_GROUPS } from '../frontend/data/acknowledgements.js';
import en from '../frontend/locales/en.json' with { type: 'json' };

const EXPECTED_ORDER = ['hosting', 'data', 'devTools', 'sponsors', 'friends'];

describe('acknowledgement groups', () => {
    it('are unique and in the expected order', () => {
        const ids = ACKNOWLEDGEMENT_GROUPS.map((group) => group.id);
        assert.deepEqual(ids, EXPECTED_ORDER);
        assert.equal(new Set(ids).size, ids.length);
    });

    it('each have an en title and description', () => {
        for (const { id } of ACKNOWLEDGEMENT_GROUPS) {
            const copy = en.acknowledgement.groups[id];
            assert.ok(copy, `missing en copy for ${id}`);
            assert.equal(typeof copy.title, 'string');
            assert.ok(copy.title.trim(), `empty title for ${id}`);
            assert.equal(typeof copy.description, 'string');
            assert.ok(copy.description.trim(), `empty description for ${id}`);
        }
    });

    it('each hold at least one item', () => {
        for (const group of ACKNOWLEDGEMENT_GROUPS) {
            assert.ok(Array.isArray(group.items) && group.items.length > 0, group.id);
        }
    });
});

describe('acknowledgement items', () => {
    const items = ACKNOWLEDGEMENT_GROUPS.flatMap((group) => group.items);

    it('have a name, an empty or https link and an optional note', () => {
        for (const item of items) {
            assert.equal(typeof item.name, 'string');
            assert.ok(item.name.trim(), 'empty name');
            assert.equal(typeof item.link, 'string', item.name);
            if (item.link) assert.equal(new URL(item.link).protocol, 'https:', item.name);
            if ('note' in item) {
                assert.equal(typeof item.note, 'string', item.name);
                assert.ok(item.note.trim(), `empty note for ${item.name}`);
            }
        }
    });

    it('list every name once across groups', () => {
        const names = items.map((item) => item.name);
        assert.equal(new Set(names).size, names.length);
    });
});
