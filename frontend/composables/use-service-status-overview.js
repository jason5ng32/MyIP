// The Service Status page and Pulse read the same in-memory snapshot.
// During boot the API returns 503 with Retry-After in seconds until it is ready.
import { onScopeDispose, watch } from 'vue';
import { fetchWithTimeout } from '../utils/fetch-with-timeout.js';
import { useRouteActive } from './use-route-active.js';

// The server currently asks for 30 seconds. Allow at most one refresh interval
// of backoff, even if an intermediary replaces the header.
const MAX_WAIT_MS = 5 * 60 * 1000;
const MAX_RETRIES = 10;
const REQUEST_MS = 10_000;

// Keep the deadline while a tool is cached away. Reactivating after it has
// elapsed should read the snapshot immediately, without a second full wait.
const waitForPage = (active, due, signal) => new Promise((resolve) => {
    const finish = () => {
        stop();
        signal.removeEventListener('abort', finish);
        resolve();
    };
    const stop = watch(active, (visible, _, onCleanup) => {
        if (!visible) return;
        const timer = setTimeout(finish, Math.max(0, due - Date.now()));
        onCleanup(() => clearTimeout(timer));
    }, { immediate: true, flush: 'sync' });
    signal.addEventListener('abort', finish, { once: true });
});

const readSnapshot = async (url, active, controller) => {
    const { signal } = controller;
    let due = 0;
    let deadline;
    for (let retries = 0; ; retries++) {
        signal.throwIfAborted();
        if (!active.value || due > Date.now()) await waitForPage(active, due, signal);
        signal.throwIfAborted();
        deadline ??= Date.now() + MAX_WAIT_MS;
        // The fetch wrapper stops its timer at headers. Include the body
        // in this attempt's deadline, leaving the startup wait outside it.
        const timer = setTimeout(() => controller.abort(), REQUEST_MS);
        try {
            const res = await fetchWithTimeout(url, { timeoutMs: REQUEST_MS, signal });
            if (res.ok) return await res.json();

            const delay = res.headers.get('Retry-After');
            const startup = res.status === 503 && /^[1-9]\d*$/.test(delay);
            due = Date.now() + Number(delay) * 1000;
            if (!startup || retries >= MAX_RETRIES || due > deadline) {
                throw Object.assign(new Error(`status ${res.status}`), { startup });
            }
        } finally {
            clearTimeout(timer);
        }
    }
};

export const useServiceStatusOverview = (active = useRouteActive()) => {
    let controller;
    let pending;
    onScopeDispose(() => controller?.abort());
    return () => {
        if (!pending) {
            controller = new AbortController();
            pending = readSnapshot('/api/service-status', active, controller).finally(() => {
                controller = undefined;
                pending = undefined;
            });
        }
        return pending;
    };
};

// A cached overview can outlive a restart. Each uncached detail URL
// handles its own startup response while the card stays open.
export const useServiceStatusDetail = (openState, active = useRouteActive()) => {
    const pending = new Set();
    onScopeDispose(() => {
        for (const controller of pending) controller.abort();
    });
    return async (id) => {
        const controller = new AbortController();
        pending.add(controller);
        const stop = watch(() => openState[id], (open) => {
            if (!open) controller.abort();
        }, { flush: 'sync' });
        try {
            return await readSnapshot(`/api/service-status/detail?id=${id}`, active, controller);
        } finally {
            stop();
            pending.delete(controller);
        }
    };
};
