// Cosmetic ad bait DOM helpers: place one bait element from a COSMETIC_BAITS
// spec (utils/features/adblock-test.js) and read whether a filter hid it.
// The file name reaches the build's chunk name: keep ad-like words out of it,
// or the filters under test may block the chunk itself.

import { isBaitHidden } from './adblock-test.js';

/** Create the bait described by `spec` ({ tag, className, attrs }) inside `host`. */
export const placeBait = (spec, host) => {
    const el = host.ownerDocument.createElement(spec.tag);
    el.className = spec.className;
    for (const [key, value] of Object.entries(spec.attrs)) el.setAttribute(key, value);
    el.style.cssText = 'display:block;width:80px;height:20px;';
    el.innerHTML = '&nbsp;';
    host.appendChild(el);
    return el;
};

/** Whether a placed bait is detached, collapsed or hidden by a style rule. */
export const readBaitHidden = (el) => {
    const view = el.ownerDocument?.defaultView ?? globalThis;
    const style = view.getComputedStyle(el);
    return isBaitHidden({
        connected: el.isConnected,
        offsetHeight: el.offsetHeight,
        display: style.display,
        visibility: style.visibility,
    });
};
