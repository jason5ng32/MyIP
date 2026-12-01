// History-aware navigation targets. `resolveBackTarget`: where the page
// breadcrumb's "Home" crumb goes — 'back' when vue-router's
// `history.state.back` is the homepage (stepping back restores the kept-alive
// page and its scroll), otherwise '/' (a push), so the crumb always lands home.
// `resolveReturnTarget`: 'back' when the previous entry is exactly `target`
// (a fullPath), else 'push' — a return trip that leaves no extra entry.

const HOME_PATH = '/';

export const resolveBackTarget = (historyState) => {
    const back = historyState?.back;
    if (typeof back !== 'string') return HOME_PATH;
    const path = back.split(/[?#]/, 1)[0];
    return path === HOME_PATH ? 'back' : HOME_PATH;
};

export const resolveReturnTarget = (historyState, target) => {
    const back = historyState?.back;
    return typeof back === 'string' && typeof target === 'string' && target !== '' && back === target
        ? 'back'
        : 'push';
};
