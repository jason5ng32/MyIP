// Tests for frontend/composables/use-cyber-atlas-tally.js: nothing reported or
// read until both a revealed code and user storage exist, then one POST and
// one GET per instance; the rarity only for the code it was read for; a failed
// report gives its claim back and still reads; a failed read leaves rarity null.
//
// The composable imports the real store module, which needs browser globals
// at import time — installed before the dynamic import below (vue loads first,
// through the static import).

import assert from 'node:assert/strict';
import { describe, it, beforeEach, afterEach } from 'node:test';
import { effectScope, reactive, ref } from 'vue';

// The store's import-time reads only; the composable gets its own storage.
globalThis.localStorage = {
    getItem: () => null,
    setItem() {},
    removeItem() {},
};
globalThis.window ??= { location: { search: '' }, addEventListener() {}, innerWidth: 1024 };
globalThis.document ??= {
    addEventListener() {},
    title: '',
    querySelector() { return null; },
    documentElement: { classList: { toggle() {} } },
};

const { useCyberAtlasTally } = await import('../frontend/composables/use-cyber-atlas-tally.js');
const { ARCHETYPE_CODES } = await import('../common/codes/cyber-atlas.js');
const { TALLY_STORAGE_KEY } = await import('../frontend/utils/features/cyber-atlas/tally-reports.js');
const { archetypeRarity } = await import('../frontend/utils/features/cyber-atlas/rarity.js');

const TALLY = {
    total: 100,
    counts: Object.fromEntries(ARCHETYPE_CODES.map((code) => [code, code === 'NOLV' ? 20 : 0])),
};

const realFetch = globalThis.fetch;
const realWarn = console.warn;
let calls;
let scope;

const memoryStorage = () => {
    const data = new Map();
    return {
        data,
        getItem: (key) => (data.has(key) ? data.get(key) : null),
        setItem: (key, value) => { data.set(key, String(value)); },
    };
};

const jsonResponse = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });

// `post` / `get`: each method's answer, or a thrown error.
const stubFetch = ({ post = jsonResponse({}), get = jsonResponse(TALLY) } = {}) => {
    globalThis.fetch = async (url, init = {}) => {
        const method = init.method ?? 'GET';
        calls.push({ url, method, body: init.body });
        const answer = method === 'POST' ? post : get;
        if (answer instanceof Error) throw answer;
        return answer;
    };
};

// Lets the watcher's awaited POST and GET settle.
const settle = async () => {
    for (let i = 0; i < 10; i += 1) await new Promise((resolve) => setImmediate(resolve));
};

const start = ({ code = null, userStorage = false } = {}) => {
    const evaluation = ref(code ? { code } : null);
    const store = reactive({ capabilities: { userStorage } });
    const storage = memoryStorage();
    scope = effectScope();
    const rarity = scope.run(() => useCyberAtlasTally(evaluation, { store, storage }));
    return { evaluation, store, storage, rarity };
};

const storedClaims = (storage) => JSON.parse(storage.getItem(TALLY_STORAGE_KEY) ?? '{}');

beforeEach(() => {
    calls = [];
    console.warn = () => {};
});
afterEach(() => {
    scope?.stop();
    scope = null;
    globalThis.fetch = realFetch;
    console.warn = realWarn;
});

describe('useCyberAtlasTally', () => {
    it('waits for user storage, then reports once and reads the rarity', async () => {
        stubFetch();
        const { store, storage, rarity } = start({ code: 'NOLV' });
        await settle();
        assert.deepEqual(calls, [], 'no report and no read without user storage');
        assert.equal(rarity.value, null);

        store.capabilities.userStorage = true;
        await settle();
        assert.deepEqual(calls.map(({ method }) => method), ['POST', 'GET']);
        assert.equal(calls[0].url, '/api/cyberatlas/tally');
        assert.deepEqual(JSON.parse(calls[0].body), { code: 'NOLV' });
        assert.equal(rarity.value, archetypeRarity(TALLY, 'NOLV'));
        assert.ok(Number.isFinite(storedClaims(storage).NOLV), 'the claim stays after a report that landed');
    });

    it('waits for a revealed code', async () => {
        stubFetch();
        const { evaluation, rarity } = start({ userStorage: true });
        await settle();
        assert.deepEqual(calls, []);
        evaluation.value = { code: 'NOLV' };
        await settle();
        assert.deepEqual(calls.map(({ method }) => method), ['POST', 'GET']);
        assert.equal(rarity.value, archetypeRarity(TALLY, 'NOLV'));
    });

    it('runs once per instance; the rarity is null for another code', async () => {
        stubFetch();
        const { evaluation, rarity } = start({ code: 'NOLV', userStorage: true });
        await settle();
        assert.equal(calls.length, 2);

        evaluation.value = { code: 'RSHT' };
        await settle();
        assert.equal(calls.length, 2, 'a code change reports nothing more');
        assert.equal(rarity.value, null);

        evaluation.value = null;
        await settle();
        evaluation.value = { code: 'NOLV' };
        await settle();
        assert.equal(calls.length, 2, 'a second reveal reports nothing more');
        assert.equal(rarity.value, archetypeRarity(TALLY, 'NOLV'));
    });

    it('gives the claim back when the report fails, and still reads', async () => {
        for (const post of [new Error('network down'), jsonResponse({ error: 'x' }, 503)]) {
            calls = [];
            stubFetch({ post });
            const { storage, rarity } = start({ code: 'NOLV', userStorage: true });
            await settle();
            assert.deepEqual(calls.map(({ method }) => method), ['POST', 'GET'], String(post));
            assert.deepEqual(storedClaims(storage), {}, 'the code may report again');
            assert.equal(rarity.value, archetypeRarity(TALLY, 'NOLV'));
            scope.stop();
        }
    });

    it('leaves the rarity null when the read fails', async () => {
        for (const get of [new Error('network down'), jsonResponse({}, 500), jsonResponse({ total: 'x' })]) {
            calls = [];
            stubFetch({ get });
            const { storage, rarity } = start({ code: 'NOLV', userStorage: true });
            await settle();
            assert.deepEqual(calls.map(({ method }) => method), ['POST', 'GET']);
            assert.equal(rarity.value, null);
            assert.ok(Number.isFinite(storedClaims(storage).NOLV), 'a failed read keeps the report\'s claim');
            scope.stop();
        }
    });
});
