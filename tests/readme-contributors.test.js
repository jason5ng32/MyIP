// Specs for scripts/readme-contributors.js: who gets an avatar, in which
// order, and that only the marked README block is rewritten. No network.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import {
    collectContributors, renderAvatars, replaceBlock, END_MARKER, START_MARKER,
} from '../scripts/readme-contributors.js';

const user = (login, id, type = 'User') => ({
    login, id, type, html_url: `https://github.com/${login}`, avatar_url: `https://avatars.githubusercontent.com/u/${id}?v=4`,
});
const pull = (number, login, id, merged_at, type) => ({ number, merged_at, user: user(login, id, type) });
const logins = (pulls, committers = []) => collectContributors(pulls, committers).map((u) => u.login);
const AI = ['claude', 'codex', 'google-antigravity', 'cursoragent'];
const AT = '2026-01-01T00:00:00Z';

describe('collectContributors', () => {
    it('lists each person once, by first merge', () => {
        assert.deepEqual(logins([
            pull(3, 'late', 30, '2026-03-01T00:00:00Z'),
            pull(1, 'early', 10, '2026-02-01T00:00:00Z'),
            pull(4, 'early', 10, '2026-04-01T00:00:00Z'),
            pull(2, 'first', 20, '2026-01-01T00:00:00Z'),
        ]), ['first', 'early', 'late', ...AI]);
    });

    it('puts the owner first, and AI accounts and bots last, each once', () => {
        const committers = [user('jason5ng32', 1), user('claude', 81847), user('person', 3), user('sentry[bot]', 4, 'Bot')];
        assert.deepEqual(logins([
            pull(1, 'sentry[bot]', 4, '2025-01-01T00:00:00Z', 'Bot'),
            pull(2, 'person', 3, AT),
            pull(3, 'jason5ng32', 1, AT),
        ], committers), ['jason5ng32', 'person', ...AI, 'sentry[bot]']);
    });

    it('lists a committer without a merged pull request after the authors, once', () => {
        const committers = [user('landed-by-hand', 5), user('person', 3), user('claude', 81847)];
        assert.deepEqual(logins([
            pull(1, 'landed-by-hand', 5, null),
            pull(2, 'person', 3, AT),
        ], committers), ['person', 'landed-by-hand', ...AI]);
    });

    it('leaves out unmerged pulls and deleted accounts', () => {
        assert.deepEqual(logins([pull(1, 'closed', 1, null), { number: 2, merged_at: AT, user: null }]), AI);
    });
});

describe('README block', () => {
    it('links the profile and loads the avatar by id', () => {
        const html = renderAvatars([user('octo-cat', 42)]);
        assert.match(html, /href="https:\/\/github\.com\/octo-cat"/);
        assert.match(html, /src="https:\/\/avatars\.githubusercontent\.com\/u\/42\?s=96"/);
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
