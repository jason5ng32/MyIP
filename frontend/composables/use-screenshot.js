// Generic DOM screenshot composable. Wraps html-to-image with retina output,
// `data-screenshot-exclude` filtering, and dynamic import so the library
// doesn't enter the initial bundle.

import { ref } from 'vue';
import { trackEvent } from '../utils/analytics.js';

// On touch-primary devices route through the OS share sheet — iOS in
// particular surfaces "Save Image" → Photos there, while a plain <a download>
// on iOS Safari only saves to Files. Desktop browsers keep the classic
// download path so a click doesn't unexpectedly open a share UI.
//
// Share payload is files-only — no `title` / `text`. IM targets like
// Telegram and WhatsApp treat title/text as an attached caption and post
// it as a separate text message after the image, which on Telegram shows
// up as a stray "filename" line. File.name still carries the suggested
// name for Save to Photos / Files / AirDrop, which read it directly.
//
// Note on the share-sheet thumbnail: iOS Safari intentionally shows a
// generic document icon instead of a QuickLook preview for Web Share API
// files (WebKit PR #5043, IPC hardening — the file URL handed to the
// system is a placeholder, so the OS can't render a thumbnail). This is
// a platform-level limitation with no developer-side workaround.
async function deliverImage(dataUrl, filename) {
    const wantsShare = typeof window !== 'undefined'
        && window.matchMedia?.('(pointer: coarse)').matches
        && typeof navigator !== 'undefined'
        && typeof navigator.canShare === 'function';
    if (wantsShare) {
        try {
            const blob = await (await fetch(dataUrl)).blob();
            const file = new File([blob], filename, { type: blob.type || 'image/png' });
            if (navigator.canShare({ files: [file] })) {
                await navigator.share({ files: [file] });
                return;
            }
        } catch (err) {
            if (err?.name === 'AbortError') return;  // user dismissed the sheet
            // Anything else: fall through to download.
        }
    }
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    a.click();
}

export function slugifyForFilename(text, fallback = 'image') {
    return String(text || '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || fallback;
}

// External CSS rules targeting SVG children (Tailwind `fill-card` etc.) are
// dropped when html-to-image serializes the SVG, so every <rect> would fall
// back to black. We force-inline the computed paint here and restore it
// afterwards.
const SVG_INLINED_PROPS = [
    'fill', 'fill-opacity',
    'stroke', 'stroke-opacity', 'stroke-width', 'stroke-linejoin', 'stroke-linecap',
    'opacity',
    'font-family', 'font-size', 'font-weight',
];

function inlineSvgComputedStyles(root) {
    if (!root || typeof window === 'undefined') return () => {};
    const targets = root.querySelectorAll('svg, svg *');
    const restorers = [];
    targets.forEach((el) => {
        const cs = window.getComputedStyle(el);
        const orig = el.getAttribute('style');
        let next = orig || '';
        SVG_INLINED_PROPS.forEach((prop) => {
            const v = cs.getPropertyValue(prop);
            if (v) next += `;${prop}:${v}`;
        });
        el.setAttribute('style', next);
        restorers.push(() => {
            if (orig === null) el.removeAttribute('style');
            else el.setAttribute('style', orig);
        });
    });
    return () => restorers.forEach((fn) => fn());
}

// CSS `filter: blur()` doesn't render reliably in iOS Safari's SVG
// <foreignObject> path. Swap it for an SVG <feGaussianBlur> referenced via
// `filter: url(#id)` — SVG filters are native to the SVG renderer and
// survive serialization. The filter <svg> lives inside the capture root so
// it gets cloned alongside the masked elements, keeping the url() reference
// self-contained.
const SVG_NS = 'http://www.w3.org/2000/svg';
function freezeInfoMaskForCapture(root) {
    if (!root || typeof document === 'undefined') return () => {};
    if (!document.documentElement.hasAttribute('data-mask-level')) return () => {};
    const targets = root.querySelectorAll('[data-mask="ip"]');
    if (!targets.length) return () => {};

    const filterId = `myip-mask-blur-${Math.random().toString(36).slice(2, 8)}`;
    const holder = document.createElementNS(SVG_NS, 'svg');
    holder.setAttribute('aria-hidden', 'true');
    holder.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden');
    const filterEl = document.createElementNS(SVG_NS, 'filter');
    filterEl.setAttribute('id', filterId);
    const blur = document.createElementNS(SVG_NS, 'feGaussianBlur');
    blur.setAttribute('stdDeviation', '6');
    filterEl.appendChild(blur);
    holder.appendChild(filterEl);
    root.appendChild(holder);

    const restorers = [() => holder.remove()];
    targets.forEach((el) => {
        const orig = el.getAttribute('style');
        el.setAttribute('style', (orig || '') + `;filter:url(#${filterId})`);
        restorers.push(() => {
            if (orig === null) el.removeAttribute('style');
            else el.setAttribute('style', orig);
        });
    });
    return () => restorers.forEach((fn) => fn());
}

// Normalize caller-provided pixelRatio into a safe >= 1 scale factor.
const normalizePixelRatio = (pixelRatio = 2) => {
    const parsed = Number(pixelRatio);
    return Math.max(1, Number.isFinite(parsed) && parsed !== 0 ? parsed : 2);
};

// WebKit (macOS Safari and all iOS browsers) rasterizes SVG <foreignObject> at
// the <svg>'s 1x width/height before drawImage() upscales it, turning
// html-to-image's pixelRatio option into a blurry 1x upscale. Scaling the root
// clone inside an explicit N× SVG with pixelRatio: 1 forces both WebKit and
// Blink to rasterize text, borders, emojis, and vector icons natively at N×.
export const buildScaledCaptureOptions = (baseWidth, baseHeight, pixelRatio = 2) => {
    const ratio = normalizePixelRatio(pixelRatio);
    if (Number.isFinite(baseWidth) && Number.isFinite(baseHeight) && baseWidth > 0 && baseHeight > 0) {
        return {
            width: Math.round(baseWidth * ratio),
            height: Math.round(baseHeight * ratio),
            pixelRatio: 1,
            backgroundColor: null,
            style: {
                transform: `scale(${ratio})`,
                transformOrigin: 'top left',
                width: `${baseWidth}px`,
                height: `${baseHeight}px`,
                margin: '0',
            },
        };
    }
    return {
        pixelRatio: ratio,
        backgroundColor: null,
    };
};

// Read resolved corner radii in CSS order [tl, tr, br, bl] scaled into output
// pixel coordinates so the post-capture rounded-corner clip matches the element.
export const readElementRadii = (computedStyle, scale = 1) => {
    if (!computedStyle) return [0, 0, 0, 0];
    const parsedScale = Number(scale);
    const factor = Number.isFinite(parsedScale) && parsedScale > 0 ? parsedScale : 1;
    const corners = [
        ['borderTopLeftRadius', 'border-top-left-radius'],
        ['borderTopRightRadius', 'border-top-right-radius'],
        ['borderBottomRightRadius', 'border-bottom-right-radius'],
        ['borderBottomLeftRadius', 'border-bottom-left-radius'],
    ];
    return corners.map(([prop, cssProp]) => {
        const raw = computedStyle[prop] ?? computedStyle.getPropertyValue?.(cssProp) ?? '';
        const parsed = parseFloat(raw);
        return Number.isFinite(parsed) && parsed > 0 ? parsed * factor : 0;
    });
};

// roundRect scales oversized radii down itself; only negatives must go.
export const traceRoundedRectPath = (ctx, width, height, radii) => {
    const [tl = 0, tr = 0, br = 0, bl = 0] = radii;
    ctx.beginPath();
    ctx.roundRect(0, 0, width, height, [tl, tr, br, bl].map((r) => Math.max(0, r)));
};

// Layout box of `el` inside `root`, in CSS px from root's border-box corner.
// Offsets, not client rects: an ancestor's transform must not move the result.
export const offsetBoxWithin = (el, root) => {
    let left = 0;
    let top = 0;
    let node = el;
    while (node && node !== root && node !== root.offsetParent) {
        left += node.offsetLeft;
        top += node.offsetTop;
        if (node !== el) {
            left += node.clientLeft;
            top += node.clientTop;
        }
        node = node.offsetParent;
    }
    if (node === root) {
        left += root.clientLeft;
        top += root.clientTop;
    } else {
        left -= root.offsetLeft;
        top -= root.offsetTop;
    }
    return { left, top, width: el.offsetWidth, height: el.offsetHeight };
};

// Largest centred rect of the image's aspect inside a box (`object-fit: contain`).
export const containRect = (box, naturalWidth, naturalHeight) => {
    if (!(naturalWidth > 0) || !(naturalHeight > 0) || !(box.width > 0) || !(box.height > 0)) return null;
    const scale = Math.min(box.width / naturalWidth, box.height / naturalHeight);
    const width = naturalWidth * scale;
    const height = naturalHeight * scale;
    return {
        left: box.left + (box.width - width) / 2,
        top: box.top + (box.height - height) / 2,
        width,
        height,
    };
};

// WebKit reports an SVG <foreignObject> snapshot loaded before the bitmaps
// inside it are decoded, so a large <img> comes out blank. An <img
// data-screenshot-overlay> (object-fit: contain, nothing painted above it)
// is hidden for the snapshot and drawn onto the output canvas instead.
const prepareImageOverlays = async (root) => {
    if (!root?.querySelectorAll) return { overlays: [], restore: () => {} };
    const images = [...root.querySelectorAll('img[data-screenshot-overlay]')];
    const overlays = [];
    const restorers = [];
    await Promise.all(images.map((img) => img.decode?.().catch(() => {})));
    for (const img of images) {
        const rect = containRect(offsetBoxWithin(img, root), img.naturalWidth, img.naturalHeight);
        if (!rect) continue;
        overlays.push({ img, rect });
        const orig = img.getAttribute('style');
        img.setAttribute('style', `${orig || ''};visibility:hidden`);
        restorers.push(() => {
            if (orig === null) img.removeAttribute('style');
            else img.setAttribute('style', orig);
        });
    }
    return { overlays, restore: () => restorers.forEach((fn) => fn()) };
};

// Redraws the capture on a fresh transparent canvas: paints the image
// overlays, and clips the root's rounded corners — WebKit <foreignObject>
// leaves opaque fringes outside a border-radius.
const finishCaptureDataUrl = async (dataUrl, radii, overlays, scale) => {
    const rounded = Array.isArray(radii) && radii.some((r) => r > 0);
    if (
        !dataUrl
        || (!rounded && !overlays.length)
        || typeof document === 'undefined'
        || typeof Image === 'undefined'
    ) {
        return dataUrl;
    }
    const img = await new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Failed to decode captured PNG'));
        image.src = dataUrl;
    });
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) return dataUrl;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return dataUrl;

    if (rounded) {
        traceRoundedRectPath(ctx, width, height, radii);
        ctx.clip();
    }
    ctx.drawImage(img, 0, 0);
    ctx.imageSmoothingQuality = 'high';
    for (const { img: source, rect } of overlays) {
        ctx.drawImage(source, rect.left * scale, rect.top * scale, rect.width * scale, rect.height * scale);
    }
    return canvas.toDataURL('image/png');
};

// Cross-origin stylesheets on `document.styleSheets` — mostly the docs
// assistant widget's, plus anything an extension or translator injected —
// make html-to-image's webfont embedding throw a SecurityError while reading
// `cssRules`. Retry once without font embedding — the live page has already
// loaded its fonts, so the rendered output is unaffected in practice.
export const toPngWithFontFallback = async (toPng, element, options) => {
    try {
        return await toPng(element, options);
    } catch (err) {
        if (err?.name !== 'SecurityError') throw err;
        return toPng(element, { ...options, skipFonts: true });
    }
};

export function useScreenshot() {
    const isCapturing = ref(false);

    // `beforeCapture(element)` lets callers mutate DOM right before capture
    // (e.g. expand a clipped container); return a teardown to restore.
    const capture = async (element, {
        filename,
        trackLabel,
        pixelRatio = 2,
        beforeCapture,
    } = {}) => {
        if (!element || isCapturing.value) return false;
        isCapturing.value = true;
        if (trackLabel) trackEvent('Screenshot', 'SaveImageClick', trackLabel);
        const cleanups = [];
        try {
            if (typeof beforeCapture === 'function') {
                const teardown = await beforeCapture(element);
                if (typeof teardown === 'function') cleanups.push(teardown);
            }
            cleanups.push(inlineSvgComputedStyles(element));
            cleanups.push(freezeInfoMaskForCapture(element));
            const { overlays, restore: restoreOverlays } = await prepareImageOverlays(element);
            cleanups.push(restoreOverlays);
            const { toPng } = await import('html-to-image');
            const ratio = normalizePixelRatio(pixelRatio);
            const baseWidth = element.offsetWidth;
            const baseHeight = element.offsetHeight;
            const radii = typeof window !== 'undefined'
                ? readElementRadii(window.getComputedStyle(element), ratio)
                : [0, 0, 0, 0];
            const rawDataUrl = await toPngWithFontFallback(toPng, element, {
                ...buildScaledCaptureOptions(baseWidth, baseHeight, pixelRatio),
                cacheBust: true,
                filter: (node) => !(node instanceof HTMLElement)
                    || !node.hasAttribute('data-screenshot-exclude'),
            });
            const dataUrl = await finishCaptureDataUrl(rawDataUrl, radii, overlays, ratio);
            // Restore DOM before opening share sheet / triggering download,
            // so the page behind the iOS share sheet shows the normal UI.
            while (cleanups.length) cleanups.pop()();
            await deliverImage(dataUrl, filename || `myip-${Date.now()}.png`);
            return true;
        } catch (err) {
            console.error('Screenshot failed:', err);
            return false;
        } finally {
            // LIFO: undo SVG inlining first, then caller's teardown.
            while (cleanups.length) cleanups.pop()();
            isCapturing.value = false;
        }
    };

    return { isCapturing, capture };
}
