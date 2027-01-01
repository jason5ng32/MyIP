// Options of the Sentry integration that tags an error `third_party_code: true`
// when none of its stack frames comes from our bundles (sentry-init.js). The
// event is still sent. `applicationKey` is the key vite.config.js stamps into
// every chunk.
export const thirdPartyTagOptions = (applicationKey) => ({
    filterKeys: [applicationKey],
    behaviour: 'apply-tag-if-exclusively-contains-third-party-frames',
    // The SDK wraps timers, listeners and fetch, and its chunk carries our key:
    // without this, its wrapper frame alone would make an error count as ours.
    ignoreSentryInternalFrames: true,
});
