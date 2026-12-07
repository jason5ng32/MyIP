// The WebGL vendor / renderer strings as sites read them: the unmasked pair
// when WEBGL_debug_renderer_info is exposed, else the plain (often generic)
// one. Shared by the Cyber Atlas probes and Browser Information.

// { vendor, renderer, hasDebugInfo }, or null without a WebGL context.
export const readWebGLInfo = () => {
    if (typeof document === 'undefined') return null;
    let gl = null;
    try {
        const canvas = document.createElement('canvas');
        gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    } catch {
        return null;
    }
    if (!gl) return null;

    const info = { vendor: '', renderer: '', hasDebugInfo: false };
    try {
        const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
        if (debugInfo) {
            info.hasDebugInfo = true;
            info.vendor = String(gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) || '');
            info.renderer = String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '');
        } else {
            info.vendor = String(gl.getParameter(gl.VENDOR) || '');
            info.renderer = String(gl.getParameter(gl.RENDERER) || '');
        }
    } catch {
        // Unreadable parameters stay empty.
    } finally {
        try { gl.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* ignore */ }
    }
    return info;
};
