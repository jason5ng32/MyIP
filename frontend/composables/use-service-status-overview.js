// The Service Status page and Pulse read the same in-memory snapshot.
// During boot the API returns 503 with Retry-After in seconds until it is ready.
import { onScopeDispose, watch } from 'vue';
import { fetchWithTimeout } from '../utils/fetch-with-timeout.js';
import { useRouteActive } from './use-route-active.js';

// The server currently asks for 30 seconds. Allow at most one refresh interval
// of backoff, even if an intermediary replaces the header.
const MAX_WAIT_MS = 5 * 60 * 1000;
const MAX_RETRIES = 10;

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

const readOverview = async (active, signal) => {
    let due = 0;
    let deadline;
    for (let retries = 0; ; retries++) {
        signal.throwIfAborted();
        if (!active.value || due > Date.now()) await waitForPage(active, due, signal);
        signal.throwIfAborted();
        deadline ??= Date.now() + MAX_WAIT_MS;
        const res = await fetchWithTimeout('/api/service-status', { timeoutMs: 10000, signal });
        if (res.ok) return res.json();

        const delay = res.headers.get('Retry-After');
        due = Date.now() + Number(delay) * 1000;
        if (res.status !== 503 || !/^[1-9]\d*$/.test(delay) || retries >= MAX_RETRIES || due > deadline) {
            throw new Error(`status ${res.status}`);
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
            pending = readOverview(active, controller.signal).finally(() => {
                controller = undefined;
                pending = undefined;
            });
        }
        return pending;
    };
};
