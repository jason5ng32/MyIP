// Web platform features Browser Information lists as supported or not.
// Existence checks only: nothing here is called, so nothing prompts for a
// permission or touches a device. Names are the APIs' own, untranslated.

const isFn = (value) => typeof value === 'function';

export const SUPPORT_FEATURES = Object.freeze([
    { id: 'webgl', name: 'WebGL', check: ({ win }) => isFn(win.WebGLRenderingContext) },
    { id: 'webgl2', name: 'WebGL 2', check: ({ win }) => isFn(win.WebGL2RenderingContext) },
    { id: 'webgpu', name: 'WebGPU', check: ({ nav }) => 'gpu' in nav },
    { id: 'wasm', name: 'WebAssembly', check: ({ win }) => typeof win.WebAssembly === 'object' && win.WebAssembly !== null },
    { id: 'webWorkers', name: 'Web Workers', check: ({ win }) => isFn(win.Worker) },
    { id: 'serviceWorker', name: 'Service Worker', check: ({ nav }) => 'serviceWorker' in nav },
    { id: 'webrtc', name: 'WebRTC', check: ({ win }) => isFn(win.RTCPeerConnection) },
    { id: 'webauthn', name: 'Web Authentication (passkeys)', check: ({ win }) => isFn(win.PublicKeyCredential) },
    { id: 'webTransport', name: 'WebTransport', check: ({ win }) => isFn(win.WebTransport) },
    { id: 'webCodecs', name: 'WebCodecs', check: ({ win }) => isFn(win.VideoEncoder) },
    { id: 'webShare', name: 'Web Share', check: ({ nav }) => isFn(nav.share) },
    { id: 'notifications', name: 'Notifications API', check: ({ win }) => isFn(win.Notification) },
    { id: 'clipboard', name: 'Async Clipboard API', check: ({ nav }) => Boolean(nav.clipboard) },
    { id: 'bluetooth', name: 'Web Bluetooth', check: ({ nav }) => 'bluetooth' in nav },
    { id: 'usb', name: 'WebUSB', check: ({ nav }) => 'usb' in nav },
    { id: 'serial', name: 'Web Serial', check: ({ nav }) => 'serial' in nav },
    { id: 'hid', name: 'WebHID', check: ({ nav }) => 'hid' in nav },
    { id: 'midi', name: 'Web MIDI', check: ({ nav }) => isFn(nav.requestMIDIAccess) },
    { id: 'webxr', name: 'WebXR', check: ({ nav }) => 'xr' in nav },
    { id: 'paymentRequest', name: 'Payment Request', check: ({ win }) => isFn(win.PaymentRequest) },
    { id: 'offscreenCanvas', name: 'OffscreenCanvas', check: ({ win }) => isFn(win.OffscreenCanvas) },
    // The API, not this page's state: the page itself is not isolated.
    { id: 'crossOriginIsolation', name: 'Cross-origin isolation', check: ({ win }) => typeof win.crossOriginIsolated === 'boolean' },
    { id: 'viewTransitions', name: 'View Transitions', check: ({ doc }) => isFn(doc.startViewTransition) },
]);

/**
 * `{ <id>: boolean }` for every feature; a check that throws reads false.
 */
export const checkSupportFeatures = ({ win = {}, nav = {}, doc = {} } = {}) => Object.fromEntries(
    SUPPORT_FEATURES.map((feature) => {
        try {
            return [feature.id, Boolean(feature.check({ win, nav, doc }))];
        } catch {
            return [feature.id, false];
        }
    }),
);
