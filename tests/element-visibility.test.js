// Tests for the cosmetic ad bait helpers (frontend/utils/features/element-visibility.js)
// over minimal fake DOM objects.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { COSMETIC_BAITS } from '../frontend/utils/features/adblock-test.js';
import { placeBait, readBaitHidden } from '../frontend/utils/features/element-visibility.js';

const fakeHost = (styleOf = () => ({ display: 'block', visibility: 'visible' })) => {
    const doc = { defaultView: { getComputedStyle: (el) => styleOf(el) } };
    doc.createElement = (tag) => ({
        tag,
        attrs: {},
        style: {},
        ownerDocument: doc,
        isConnected: true,
        offsetHeight: 20,
        setAttribute(key, value) { this.attrs[key] = value; },
    });
    return {
        ownerDocument: doc,
        children: [],
        appendChild(el) { this.children.push(el); },
    };
};

describe('placeBait', () => {
    it('builds the spec element inside the host', () => {
        const host = fakeHost();
        const el = placeBait(COSMETIC_BAITS['adsense-slot'], host);
        assert.equal(el.tag, 'ins');
        assert.equal(el.className, 'adsbygoogle');
        assert.deepEqual(el.attrs, COSMETIC_BAITS['adsense-slot'].attrs);
        assert.equal(el.style.cssText, 'display:block;width:80px;height:20px;');
        assert.equal(el.innerHTML, '&nbsp;');
        assert.deepEqual(host.children, [el]);
    });
});

describe('readBaitHidden', () => {
    it('reads a visible bait as not hidden', () => {
        assert.equal(readBaitHidden(placeBait(COSMETIC_BAITS['ad-container'], fakeHost())), false);
    });

    it('reads detached, collapsed or styled-away baits as hidden', () => {
        const spec = COSMETIC_BAITS['ad-container'];
        const detached = placeBait(spec, fakeHost());
        detached.isConnected = false;
        assert.equal(readBaitHidden(detached), true);

        const collapsed = placeBait(spec, fakeHost());
        collapsed.offsetHeight = 0;
        assert.equal(readBaitHidden(collapsed), true);

        assert.equal(readBaitHidden(placeBait(spec, fakeHost(() => ({ display: 'none', visibility: 'visible' })))), true);
        assert.equal(readBaitHidden(placeBait(spec, fakeHost(() => ({ display: 'block', visibility: 'hidden' })))), true);
    });
});
