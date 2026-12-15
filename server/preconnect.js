// Origins the page connects to first: the first two IP cards fetch them as
// soon as they mount. index.html preconnects to them (held in step by
// tests/preconnect.test.js) and frontend-server.js repeats them as a `Link`
// header on the page, which lets a fronting layer send it as an Early Hint.

export const PRECONNECT_ORIGINS = Object.freeze(['https://4.ipcheck.ing', 'https://6.ipcheck.ing']);

export const PRECONNECT_LINK = PRECONNECT_ORIGINS
    .map((origin) => `<${origin}>; rel=preconnect; crossorigin`)
    .join(', ');
