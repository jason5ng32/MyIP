// useAboutLink() with a reactive fake route, a router whose replace lands on
// that route, and the sheet as two refs: the link opens the sheet, the open
// sheet writes its tab, and the two directions never echo each other.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { effectScope, nextTick, reactive, ref } from 'vue';
import { useAboutLink } from '../frontend/composables/use-about-link.js';

const flush = async () => {
    for (let i = 0; i < 4; i += 1) await nextTick();
};

const setup = ({ name = 'home', path = '/', query = {}, hash = '' } = {}) => {
    const route = reactive({ name, path, query, hash });
    const active = ref(true);
    const isOpen = ref(false);
    const tab = ref('about');
    const opened = [];
    const replaced = [];
    const router = {
        replace: (to) => {
            replaced.push(to);
            route.query = to.query;
        },
    };
    const open = (next) => {
        opened.push(next);
        tab.value = next;
        isOpen.value = true;
    };
    const scope = effectScope();
    scope.run(() => useAboutLink({ isOpen, tab, open, route, router, active }));
    return { route, active, isOpen, tab, opened, replaced, scope };
};

describe('useAboutLink()', () => {
    it('opens the sheet on a linked tab at arrival, without rewriting the URL', async () => {
        const { opened, replaced, isOpen, scope } = setup({ query: { about: 'changelog', hl: 'fr' } });
        await flush();
        assert.deepEqual(opened, ['changelog']);
        assert.equal(isOpen.value, true);
        assert.deepEqual(replaced, []);
        scope.stop();
    });

    it('ignores a value naming no tab', async () => {
        const { opened, replaced, scope } = setup({ query: { about: 'nope' } });
        await flush();
        assert.deepEqual(opened, []);
        assert.deepEqual(replaced, []);
        scope.stop();
    });

    it('follows the sheet: open, switch tab, close — keeping the rest of the URL', async () => {
        const { route, isOpen, tab, opened, replaced, scope } = setup({
            name: 'tool', path: '/tools/asn', query: { q: 'AS13335' }, hash: '#top',
        });
        isOpen.value = true;
        await flush();
        tab.value = 'acknowledgement';
        await flush();
        isOpen.value = false;
        await flush();
        assert.deepEqual(replaced, [
            { path: '/tools/asn', query: { q: 'AS13335', about: 'about' }, hash: '#top' },
            { path: '/tools/asn', query: { q: 'AS13335', about: 'acknowledgement' }, hash: '#top' },
            { path: '/tools/asn', query: { q: 'AS13335' }, hash: '#top' },
        ]);
        assert.deepEqual(route.query, { q: 'AS13335' });
        assert.deepEqual(opened, ['about', 'acknowledgement'], 'each echo is the tab already shown');
        assert.equal(isOpen.value, false, 'closing is not undone by the link');
        scope.stop();
    });

    it('writes nothing once its route is left, and nothing while its page is cached', async () => {
        const { route, active, isOpen, replaced, scope } = setup({ query: { about: 'changelog' } });
        await flush();
        route.name = 'tool';
        route.path = '/tools/asn';
        route.query = {};
        isOpen.value = false;
        await flush();
        active.value = false;
        isOpen.value = true;
        await flush();
        assert.deepEqual(replaced, []);
        scope.stop();
    });

    it('reads no link while its page is cached, and reopens on return to a linked URL', async () => {
        const { route, active, isOpen, opened, scope } = setup();
        active.value = false;
        route.name = 'tool';
        route.path = '/tools/asn';
        route.query = { about: 'changelog' };
        await flush();
        assert.deepEqual(opened, []);
        route.name = 'home';
        route.path = '/';
        route.query = { about: 'acknowledgement' };
        active.value = true;
        await flush();
        assert.deepEqual(opened, ['acknowledgement']);
        assert.equal(isOpen.value, true);
        scope.stop();
    });

    it('reopens when a page change closed the sheet onto the same linked tab', async () => {
        const { route, isOpen, opened, replaced, scope } = setup({
            name: 'tool', path: '/tools/asn', query: { about: 'changelog' },
        });
        await flush();
        route.path = '/tools/whois';
        isOpen.value = false;
        await flush();
        assert.deepEqual(opened, ['changelog', 'changelog']);
        assert.equal(isOpen.value, true);
        assert.deepEqual(replaced, []);
        scope.stop();
    });
});
