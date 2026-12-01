// Spec for frontend/utils/features/service-status-summary.js: the Pulse
// panel's count of services with issues from the overview payload.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { summarizeServiceStatus } from '../frontend/utils/features/service-status-summary.js';

const overview = (...indicators) => ({
    updatedAt: '2026-11-28T00:00:00Z',
    providers: indicators.map((indicator, i) => ({ id: `p${i}`, name: `P${i}`, page: '', indicator })),
});

describe('summarizeServiceStatus', () => {
    it('counts minor, major and critical as issues', () => {
        assert.deepEqual(summarizeServiceStatus(overview('none', 'minor', 'major', 'critical')), { issues: 3 });
    });

    it('all fine is zero issues', () => {
        assert.deepEqual(summarizeServiceStatus(overview('none', 'none')), { issues: 0 });
    });

    it('maintenance and unknown are not issues', () => {
        assert.deepEqual(summarizeServiceStatus(overview('none', 'maintenance', 'unknown')), { issues: 0 });
    });

    it('nothing to say when every provider is unknown or none are listed', () => {
        assert.equal(summarizeServiceStatus(overview('unknown', 'unknown')), null);
        assert.equal(summarizeServiceStatus(overview()), null);
        assert.equal(summarizeServiceStatus({}), null);
        assert.equal(summarizeServiceStatus(null), null);
    });
});
