// Preloaded by `pnpm test` (node --import) before any spec. Keeps the shared
// logger off stdout: a spec process reports its results there as binary
// frames, and a log line landing inside one makes the runner lose results or
// wait forever. To see logs, set LOG_LEVEL (e.g. `LOG_LEVEL=info pnpm test`);
// JSON output then keeps the logger off its pino-pretty worker thread, which
// can keep a finished spec process from exiting.
process.env.LOG_LEVEL ??= 'silent';
process.env.LOG_FORMAT ??= 'json';
