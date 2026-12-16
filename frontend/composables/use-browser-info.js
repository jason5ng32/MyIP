// Runs Browser Information once per call of `run`: the local snapshot and
// the test endpoint's trace in parallel, then the page model with feature
// values. Emits `browserinfo:finished` for the report. Collectors are
// injectable for tests.

import { ref, shallowRef } from 'vue';
import { emitAppEvent } from '../utils/app-events.js';
import { collectSnapshot, fetchConnectionTrace } from '../utils/features/browser-info/collect.js';
import { buildBrowserInfo, withFeatureValues } from '../utils/features/browser-info/groups.js';

export const useBrowserInfo = ({
    collect = collectSnapshot,
    fetchTrace = fetchConnectionTrace,
    emit = emitAppEvent,
} = {}) => {
    // 'idle' | 'running' | 'finished' | 'error'
    const status = ref('idle');
    const info = shallowRef(null);

    const run = async () => {
        if (status.value === 'running') return;
        status.value = 'running';
        try {
            // The trace fails soft (null hides its card); only the local snapshot can fail.
            const [snapshot, trace] = await Promise.all([collect(), fetchTrace()]);
            const built = buildBrowserInfo(snapshot, { trace });
            info.value = await withFeatureValues(built);
            status.value = 'finished';
            emit('browserinfo:finished', built.report);
        } catch (error) {
            console.error('Browser Information collection failed:', error);
            status.value = 'error';
        }
    };

    return { status, info, run };
};
