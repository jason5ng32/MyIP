// Loads the poster's avatar as a data: URL. One deadline covers the whole
// load: the response headers, the body and the conversion.

const blobToDataUrl = (blob) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error || new Error('Failed to read avatar blob'));
    reader.readAsDataURL(blob);
});

/** Resolves with the data: URL; rejects on an HTTP, network or read failure, or after `timeoutMs`. */
export const loadAvatarDataUrl = async (url, { timeoutMs, toDataUrl = blobToDataUrl }) => {
    const controller = new AbortController();
    let timer;
    const deadline = new Promise((_, reject) => {
        timer = setTimeout(() => {
            reject(new Error(`Avatar timed out after ${timeoutMs}ms`));
            controller.abort();
        }, timeoutMs);
    });
    const load = async () => {
        const res = await fetch(url, {
            referrerPolicy: 'no-referrer',
            mode: 'cors',
            credentials: 'omit',
            signal: controller.signal,
        });
        if (!res.ok) throw new Error(`Avatar HTTP ${res.status}`);
        return toDataUrl(await res.blob());
    };
    try {
        return await Promise.race([load(), deadline]);
    } finally {
        clearTimeout(timer);
    }
};
