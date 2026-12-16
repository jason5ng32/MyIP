// Tests for server/http-log-level.js, run through pino-http: it hands a plain
// 5xx no `err`, and only attaches its own error to the line afterwards.

import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { describe, it } from 'node:test';
import pino from 'pino';
import pinoHttp from 'pino-http';
import { httpLogLevel } from '../server/http-log-level.js';

const levelOf = (statusCode, eventName = 'finish', ...args) => {
    const lines = [];
    const logger = pino({}, { write: (line) => lines.push(JSON.parse(line)) });
    const res = Object.assign(new EventEmitter(), { statusCode });
    pinoHttp({ logger, customLogLevel: httpLogLevel })({ method: 'GET', url: '/', headers: {} }, res);
    res.emit(eventName, ...args);
    assert.equal(lines.length, 1);
    return pino.levels.labels[lines[0].level];
};

describe('httpLogLevel', () => {
    it('logs a 5xx answer at warn, like a 4xx', () => {
        assert.equal(levelOf(500), 'warn');
        assert.equal(levelOf(503), 'warn');
        assert.equal(levelOf(404), 'warn');
        assert.equal(levelOf(200), 'info');
    });

    it('logs a failed response stream at error', () => {
        assert.equal(levelOf(200, 'error', new Error('write failed')), 'error');
    });
});
