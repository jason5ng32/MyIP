// Precompressed static assets: what the build compresses
// (common/precompress-plugin.js) and the encodings the static server
// (server/precompressed-assets.js) looks for beside each file. Kept here so
// both sides agree on extensions, suffixes and skip rules.

// Under the output directory's `assets/` only.
export const PRECOMPRESS_DIR = 'assets';
export const PRECOMPRESS_EXTENSIONS = Object.freeze(['.js', '.css']);
// Below this the encoding overhead outweighs the saving.
export const PRECOMPRESS_MIN_BYTES = 1024;

// Content codings in the server's order of preference, with their suffix.
export const PRECOMPRESS_ENCODINGS = Object.freeze([
    Object.freeze({ coding: 'br', suffix: '.br' }),
    Object.freeze({ coding: 'gzip', suffix: '.gz' }),
]);

const extensionOf = (name) => {
    const dot = name.lastIndexOf('.');
    return dot > name.lastIndexOf('/') ? name.slice(dot).toLowerCase() : '';
};

// A file whose type gets precompressed variants (by name only).
export const isPrecompressible = (name) => PRECOMPRESS_EXTENSIONS.includes(extensionOf(String(name)));

// Whether the build compresses this file at all.
export const shouldPrecompress = (name, bytes) => isPrecompressible(name) && bytes >= PRECOMPRESS_MIN_BYTES;

// A variant is kept only when it is smaller than the original.
export const keepsCompressed = (originalBytes, compressedBytes) => compressedBytes < originalBytes;
