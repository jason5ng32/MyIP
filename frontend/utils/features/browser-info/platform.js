// Browser / OS / engine / architecture / device for Browser Information,
// from two ua-parser-js readings: the UA string alone (`uaResult`) and the
// one with Client Hints and feature checks merged in (`chResult`;
// `clientHints` = `{ osVersion, architecture }`, whether the hints supplied
// each). The second is shown; a UA value a browser freezes is never shown as
// the real one — it becomes "not provided", and the UA string's reading
// appears as a note.

// Chromium's reduced UA keeps only the major version: "138.0.0.0".
const REDUCED_VERSION_RE = /^(\d+)\.0\.0\.0$/;

// Frozen UA values:
// - Chromium's reduced UA: macOS 10_15_7, Android "10; K", CrOS 14541.0.0
//   (https://www.chromium.org/updates/ua-reduction/); Safari also sends
//   10_15_7 and Firefox 10.15 on every current macOS.
// - "Windows NT 10.0" covers Windows 10 and 11
//   (https://learn.microsoft.com/en-us/microsoft-edge/web-platform/how-to-detect-win11)
// - Safari's AppleWebKit/605.1.15 token.
const FROZEN_MACOS_RE = /^10\.15(\.7)?$/;
const FROZEN_ANDROID_MODEL = 'K';
const FROZEN_CROS_VERSION = '14541.0.0';
const FROZEN_WEBKIT_VERSION = '605.1.15';

// ua-parser's architecture names, as shown.
const ARCHITECTURES = { amd64: 'x86-64', ia32: 'x86', arm64: 'ARM64', arm: 'ARM', armhf: 'ARM' };

const str = (value) => (typeof value === 'string' && value.trim() ? value.trim() : null);
const joined = (...parts) => parts.filter(Boolean).join(' ') || null;

// ua-parser names phone builds "Mobile Chrome" / "Mobile Safari".
const browserOf = (result) => {
    const name = str(result?.browser?.name)?.replace(/^Mobile /, '');
    return name ? { name, version: str(result.browser.version) } : null;
};

const archOf = (result) => {
    const arch = str(result?.cpu?.architecture);
    return arch ? (ARCHITECTURES[arch] ?? arch) : null;
};

const isFrozenUaOs = (uaResult) => {
    const name = uaResult?.os?.name;
    const version = str(uaResult?.os?.version);
    if (name === 'macOS') return !version || FROZEN_MACOS_RE.test(version);
    if (name === 'Windows') return version === '10';
    if (name === 'Android') return uaResult?.device?.model === FROZEN_ANDROID_MODEL;
    if (name === 'Chrome OS') return version === FROZEN_CROS_VERSION;
    return false;
};

// The UA string's OS as it reads: Windows by its NT token, else ua-parser's.
const uaOsText = (uaResult) => {
    const ntToken = String(uaResult?.ua ?? '').match(/Windows NT [\d.]+/);
    if (uaResult?.os?.name === 'Windows' && ntToken) return ntToken[0];
    return joined(str(uaResult?.os?.name), str(uaResult?.os?.version));
};

/**
 * Everything the system group and the hero show. `uaRow` is the UA string's
 * reading where it differs from the shown one (OS: or is frozen); an iPad
 * asking for desktop sites (a Mac UA, caught by the feature check) reads as
 * a probable iPad; `model` is undefined for a desktop (no row).
 * `clientHints` ({ osVersion, architecture } booleans) says which fields
 * Client Hints supplied; absent = none.
 */
export const resolvePlatform = ({ uaResult, chResult, clientHints = {} }) => {
    const ipad = chResult?.device?.model === 'iPad' && uaResult?.os?.name === 'macOS';
    const blink = chResult?.engine?.name === 'Blink';
    const unreduce = (version) => (blink && version?.match(REDUCED_VERSION_RE)?.[1]) || version;

    const shownBrowser = browserOf(chResult);
    const uaBrowser = browserOf(uaResult);
    const browserDiffers = uaBrowser && shownBrowser
        && (uaBrowser.name !== shownBrowser.name || uaBrowser.version !== shownBrowser.version);

    // Without a Client Hints version the UA string's is all there is: left out
    // when frozen, or when it belongs to another OS than the one shown.
    const uaText = uaOsText(uaResult);
    const uaFrozen = isFrozenUaOs(uaResult);
    const osName = ipad ? 'iPadOS' : str(chResult?.os?.name);
    const sameOs = str(uaResult?.os?.name) === osName;
    const uaVersion = uaFrozen || !sameOs ? null : str(uaResult?.os?.version);
    const osVersion = clientHints.osVersion && !ipad ? str(chResult?.os?.version) : uaVersion;
    const osShown = joined(osName, osVersion);
    const osUaRow = ipad || (clientHints.osVersion ? uaText !== osShown : uaFrozen || !sameOs) ? uaText : null;

    const engineName = str(chResult?.engine?.name);
    const engineVersion = unreduce(str(chResult?.engine?.version));

    // Architecture from Client Hints only: UA strings freeze it.
    const arch = clientHints.architecture ? archOf(chResult) : null;
    const uaArch = archOf(uaResult);

    const type = str(chResult?.device?.type) ?? 'desktop';
    const model = str(chResult?.device?.model);

    return {
        browser: {
            primary: shownBrowser && { ...shownBrowser, version: unreduce(shownBrowser.version) },
            uaRow: browserDiffers ? uaBrowser : null,
        },
        os: {
            primary: osName ? { name: osName, version: osVersion, probableIpad: ipad } : null,
            uaRow: osName ? osUaRow : null,
            uaFrozen,
        },
        engine: engineName
            ? { name: engineName, version: engineName === 'WebKit' && engineVersion === FROZEN_WEBKIT_VERSION ? null : engineVersion }
            : null,
        arch: { value: arch, uaRow: uaArch && uaArch !== arch ? uaArch : null },
        device: { type, probable: ipad },
        model: type === 'desktop' || ipad ? undefined : { value: model === FROZEN_ANDROID_MODEL ? null : model },
    };
};
