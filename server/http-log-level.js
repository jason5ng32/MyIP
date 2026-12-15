// Level of the LOG_HTTP access-log line (pino-http's `customLogLevel`).
// `err` is set only when the response stream itself failed. A 5xx answer stays
// at warn: server/logger.js turns every error line into a Sentry issue, and a
// failing handler already logs its own.
export const httpLogLevel = (req, res, err) => {
    if (err) return 'error';
    return res.statusCode >= 400 ? 'warn' : 'info';
};
