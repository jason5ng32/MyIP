// Spec for frontend/utils/features/pulse-hijack.js: a route hijack row's
// AS labels and the facts its description sentence reads from an
// outage-feed event.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { asLabel, describeHijack } from '../frontend/utils/features/pulse-hijack.js';

const hijack = (over = {}) => ({
    kind: 'hijack',
    id: 'h-1',
    asns: [{ asn: 64502, name: 'Sample Access Networks' }],
    hijacker: { asn: 64501, name: 'Example Transit Ltd' },
    prefixes: ['192.0.2.0/24'],
    prefixCount: 1,
    peers: 13,
    ...over,
});

describe('asLabel', () => {
    it('names the AS when a name is known', () => {
        assert.equal(asLabel({ asn: 64501, name: 'Example' }), 'AS64501: Example');
        assert.equal(asLabel({ asn: 64501, name: null }), 'AS64501');
    });
});

describe('describeHijack', () => {
    it('reads a one-victim, fully listed hijack', () => {
        assert.deepEqual(describeHijack(hijack()), {
            victim: 'AS64502: Sample Access Networks',
            otherVictims: 0,
            hijacker: 'AS64501: Example Transit Ltd',
            prefixes: ['192.0.2.0/24'],
            prefixCount: 1,
            morePrefixes: false,
            peers: 13,
        });
    });

    it('counts the other victims and flags prefixes beyond the listed ones', () => {
        const story = describeHijack(hijack({
            asns: [{ asn: 64502, name: null }, { asn: 64503, name: 'Other' }, { asn: 64504, name: null }],
            prefixes: ['192.0.2.0/24', '198.51.100.0/24', '203.0.113.0/24'],
            prefixCount: 18,
        }));
        assert.equal(story.victim, 'AS64502');
        assert.equal(story.otherVictims, 2);
        assert.equal(story.prefixCount, 18);
        assert.equal(story.morePrefixes, true);
    });

    it('never reports fewer prefixes than it lists', () => {
        const story = describeHijack(hijack({ prefixes: ['192.0.2.0/24', '198.51.100.0/24'], prefixCount: undefined }));
        assert.equal(story.prefixCount, 2);
        assert.equal(story.morePrefixes, false);
    });

    it('is null without a victim, the announcing AS, a prefix or peers', () => {
        assert.equal(describeHijack(hijack({ asns: [] })), null);
        assert.equal(describeHijack(hijack({ hijacker: null })), null);
        assert.equal(describeHijack(hijack({ prefixes: [] })), null);
        assert.equal(describeHijack(hijack({ prefixes: 3 })), null);
        assert.equal(describeHijack(hijack({ peers: 0 })), null);
        assert.equal(describeHijack(undefined), null);
    });
});
