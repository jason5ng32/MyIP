// Specs for scripts/readme-contributors.js: who gets an avatar, in which
// order, and that only the marked README block is rewritten. No network.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import {
    collectContributors, renderAvatars, replaceBlock, END_MARKER, START_MARKER,
} from '../scripts/readme-contributors.js';

const pull = (number, login, id, merged_at, type = 'User') => ({ number, merged_at, user: { login, id, type } });

describe('collectContributors', () => {
    it('lists each person once, by first merge', () => {
        const people = collectContributors([
            pull(3, 'late', 30, '2026-03-01T00:00:00Z'),
            pull(1, 'early', 10, '2026-02-01T00:00:00Z'),
            pull(4, 'early', 10, '2026-04-01T00:00:00Z'),
            pull(2, 'first', 20, '2026-01-01T00:00:00Z'),
        ]);
        assert.deepEqual(people.map((p) => p.login), ['first', 'early', 'late']);
    });

    it('leaves out unmerged pulls, bots, the owner, AI and deleted accounts', () => {
        const at = '2026-01-01T00:00:00Z';
        assert.deepEqual(collectContributors([
            pull(1, 'closed', 1, null),
            pull(2, 'sentry[bot]', 2, at, 'Bot'),
            pull(3, 'jason5ng32', 3, at),
            pull(4, 'Claude', 4, at),
            { number: 5, merged_at: at, user: null },
        ]), []);
    });
});

describe('README block', () => {
    it('links the profile and loads the avatar by id', () => {
        const html = renderAvatars([{ id: 42, login: 'octo-cat' }]);
        assert.match(html, /href="https:\/\/github\.com\/octo-cat"/);
        assert.match(html, /avatars\.githubusercontent\.com\/u\/42\?s=96/);
        assert.match(html, /alt="octo-cat"/);
    });

    it('rewrites only what is between the markers, and is repeatable', () => {
        const readme = `before\n${START_MARKER}\nold\n${END_MARKER}\nafter\n`;
        const next = replaceBlock(readme, 'new');
        assert.equal(next, `before\n${START_MARKER}\nnew\n${END_MARKER}\nafter\n`);
        assert.equal(replaceBlock(next, 'new'), next);
    });

    it('throws without markers', () => {
        assert.throws(() => replaceBlock('no markers', 'new'), /markers not found/);
    });

    it('README.md carries the markers and fits Docker Hub (25,000 bytes)', () => {
        const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
        assert.ok(readme.includes(START_MARKER) && readme.includes(END_MARKER));
        assert.ok(Buffer.byteLength(readme) <= 25000);
    });
});
