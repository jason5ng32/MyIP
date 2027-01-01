// Verify fixed preview sequencing, formal readings, and session cancellation.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import CloudflareEngine from '@cloudflare/speedtest';
import {
  computeCloudSyncScore, createSpeedTestSession, formatTransferredBytes,
  getSpeedTestFailure, getSpeedTestLiveValues, sumSpeedTestTransferredBytes,
} from '../frontend/utils/features/speedtest-session.js';

const packages = () => ({
  latency: { count: 30 }, download: { bytes: 50e6, count: 4 }, upload: { bytes: 15e6, count: 4 },
});

const samples = (count) => ({ results: { 1e5: { timings: Array.from({ length: count }, () => ({})) } } });
const latencySamples = (count) => ({ results: { timings: Array.from({ length: count }, () => ({})) } });

const fixture = (options) => {
  const engines = [];
  class Engine {
    constructor(config) {
      this.config = config;
      this.results = { raw: { download: samples(1) } };
      this.plays = 0;
      this.pauses = 0;
      engines.push(this);
    }
    play() { this.plays++; }
    pause() { this.pauses++; }
    finish() { this.onFinish(this.results); }
  }
  const config = packages();
  return { config, engines, session: createSpeedTestSession(Engine, config, options) };
};

test('preview is fixed and formal settings are captured before the preview starts', () => {
  const { session, engines, config } = fixture();
  assert.deepEqual(engines[0].config.measurements, [
    { type: 'latency', numPackets: 2 },
    { type: 'download', bytes: 1e5, count: 1, bypassMinDuration: true },
  ]);
  assert.equal(engines[0].config.bandwidthMinRequestDuration, 0);
  assert.equal(engines[0].config.logAimApiUrl, null);
  config.download.bytes = 1e6;
  session.play();
  const delivered = [];
  session.onResultsChange = () => delivered.push(session.results);
  engines[0].finish();
  assert.equal(delivered.at(-1), engines[0].results, 'flush the preview before switching');
  assert.equal(session.isProbe, false);
  assert.equal(engines[1].plays, 1);
  assert.deepEqual(engines[1].config.measurements, [
    { type: 'latency', numPackets: 30 },
    { type: 'download', bytes: 50e6, count: 4 },
    { type: 'upload', bytes: 15e6, count: 4 },
  ]);
  assert.equal(session.results, engines[1].results);
});

test('a paused preview cannot auto-start the formal run; resume never repeats the preview', () => {
  const { session, engines } = fixture();
  session.play();
  session.pause();
  engines[0].finish();
  assert.equal(engines[1].plays, 0);
  session.play();
  session.play();
  assert.equal(engines.length, 2);
  assert.equal(engines[1].plays, 1);
});

test('destroy and phase replacement ignore saved callbacks from the old engine', () => {
  const { session, engines } = fixture();
  let updates = 0;
  session.onResultsChange = () => updates++;
  const oldUpdate = engines[0].onResultsChange;
  session.play();
  engines[0].finish();
  oldUpdate();
  assert.equal(updates, 1);
  const lateFinish = engines[1].onFinish;
  session.destroy();
  lateFinish(engines[1].results);
  session.play();
  assert.equal(updates, 1);
  assert.equal(engines[1].plays, 1);
});

test('a preview without a download sample ends the run and never launches the formal test', () => {
  const { session, engines } = fixture();
  const errors = [];
  const finishes = [];
  session.onError = (value) => errors.push(value);
  session.onFinish = (results, failure) => finishes.push(failure);
  session.play();
  engines[0].results.raw = { latency: latencySamples(2), download: samples(0) };
  engines[0].onError('connection failed');
  assert.deepEqual(finishes, [], 'a failed request is no verdict');
  engines[0].finish();
  assert.deepEqual(errors, ['connection failed']);
  assert.deepEqual(finishes, ['preview: no download samples; last error: connection failed']);
  assert.equal(engines.length, 1);
});

test('a preview that lost its pings still hands over to the formal run', () => {
  const { session, engines } = fixture();
  session.play();
  engines[0].onError('ping lost');
  engines[0].onError('ping lost');
  engines[0].finish();
  assert.equal(session.isProbe, false);
  assert.equal(engines[1].plays, 1);
});

test('a failed run names the last error of its own phase only', () => {
  for (const [formalError, expected] of [
    [null, 'no latency / download / upload samples'],
    ['transfer refused', 'no latency / download / upload samples; last error: transfer refused'],
  ]) {
    const { session, engines } = fixture();
    const finishes = [];
    session.onFinish = (results, failure) => finishes.push(failure);
    session.play();
    engines[0].onError('ping lost');
    engines[0].finish();
    engines[1].results.raw = {};
    if (formalError) engines[1].onError(formalError);
    engines[1].finish();
    assert.deepEqual(finishes, [expected]);
  }
});

test('the verdict needs a sample of every type and no fatal engine error', () => {
  const full = { latency: latencySamples(1), download: samples(1), upload: samples(1) };
  assert.equal(getSpeedTestFailure(full), null);
  assert.equal(getSpeedTestFailure({ ...full, upload: samples(0) }), 'no upload samples');
  assert.equal(getSpeedTestFailure({ ...full, latency: latencySamples(0), download: samples(0) }), 'no latency / download samples');
  assert.equal(getSpeedTestFailure({ ...full, error: 'fatal' }), 'fatal');
  assert.equal(getSpeedTestFailure(undefined), 'no latency / download / upload samples');
  assert.equal(getSpeedTestFailure({ download: samples(1) }, { isProbe: true }), null);
});

test('requests that keep failing slowly end the run; quick, spread out or side failures do not', () => {
  let time = 0;
  const { session, engines } = fixture({ now: () => time });
  const finishes = [];
  session.onFinish = (results, failure) => finishes.push(failure);
  session.play();
  engines[0].finish();
  const [, formal] = engines;
  formal.results.raw = { latency: latencySamples(0) };
  const failAfter = (ms, error = 'timed out') => { time += ms; formal.onError(error); };

  for (let i = 0; i < 5; i += 1) failAfter(100);
  formal.results.raw.latency = latencySamples(1);
  failAfter(20_000);
  failAfter(20_000, 'Connection error while measuring loaded latency: timed out');
  failAfter(0, 'Connection error while measuring packet loss: ICE connection timeout!');
  session.pause();
  time += 60_000;
  session.play();
  failAfter(10);
  failAfter(10);
  assert.deepEqual(finishes, []);
  failAfter(15_000);
  assert.deepEqual(finishes, ['requests kept failing; last error: timed out']);
  const pauses = formal.pauses;
  assert(pauses > 0);
  formal.onError('late');
  formal.finish();
  session.play();
  assert.equal(finishes.length, 1);
  assert.equal(formal.plays, 2);
});

test('phase notifications group preview work and ignore phases from an old engine', () => {
  const { session, engines } = fixture();
  const phases = [];
  session.onPhaseChange = phase => phases.push(phase);
  const oldPhase = engines[0].onPhaseChange;
  engines[0].onPhaseChange({ measurement: { type: 'latency' } });
  engines[0].onPhaseChange({ measurement: { type: 'download' } });
  session.play();
  engines[0].finish();
  engines[1].onPhaseChange({ measurement: { type: 'latency' } });
  oldPhase({ measurement: { type: 'download' } });
  engines[1].onPhaseChange({ measurement: { type: 'download' } });
  engines[1].onPhaseChange({ measurement: { type: 'upload' } });
  assert.deepEqual(phases, ['probe', 'probe', 'latency', 'download', 'upload']);
  const latePhase = engines[1].onPhaseChange;
  session.destroy();
  latePhase({ measurement: { type: 'latency' } });
  assert.equal(phases.length, 5);
});

test('formal metrics replace preview readings only when their own samples arrive', () => {
  const values = { downloadSpeed: 90, latency: 12, jitter: 3, uploadSpeed: 0 };
  const results = {
    raw: { latency: { results: { timings: [] } }, download: { results: {} } },
    getDownloadBandwidth: () => 2e6,
    getUnloadedLatency: () => 30,
    getUnloadedJitter: () => 0,
  };
  Object.assign(values, getSpeedTestLiveValues(results));
  assert.equal(values.downloadSpeed, 90);
  assert.equal(values.latency, 12);
  results.raw.latency.results.timings.push({});
  Object.assign(values, getSpeedTestLiveValues(results));
  assert.equal(values.latency, 30);
  assert.equal(values.jitter, 3);
  assert.equal(values.downloadSpeed, 90);
  results.raw.latency.results.timings.push({});
  results.raw.download.results[50e6] = { timings: [{}] };
  Object.assign(values, getSpeedTestLiveValues(results));
  assert.equal(values.jitter, 0);
  assert.equal(values.downloadSpeed, 2, 'the faster preview does not bias the formal reading');
});

// Run the installed engine over a mocked network; `failing(request, index)` picks the requests that are refused.
const mockNetwork = (t, { failing = () => false, resourceTiming = true } = {}) => {
  const requests = [];
  const timings = new Map();
  const originalPerformance = Object.getOwnPropertyDescriptor(globalThis, 'performance');
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { location: { origin: 'https://example.test' } } });
  Object.defineProperty(globalThis, 'performance', { configurable: true, value: {
    now: () => 0, clearResourceTimings: () => timings.clear(), setResourceTimingBufferSize: () => {},
    getEntriesByName: (url) => (timings.has(url) ? [timings.get(url)] : []),
  } });
  t.after(() => {
    Object.defineProperty(globalThis, 'performance', originalPerformance);
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
    else delete globalThis.window;
  });
  t.mock.method(console, 'log', () => {});
  t.mock.method(console, 'warn', () => {});
  t.mock.method(globalThis, 'fetch', async (url, options = {}) => {
    const bytes = Number(new URL(url).searchParams.get('bytes'));
    const method = options.method || 'GET';
    const request = { bytes, method };
    requests.push(request);
    if (failing(request, requests.length - 1)) throw new TypeError('Failed to fetch');
    // The engine drains the body through a stream reader; its end is when the
    // resource timing entry exists. W3C transferSize reflects response octets only.
    const reader = { read: async () => {
      await new Promise(resolve => setTimeout(resolve, 2));
      if (resourceTiming || bytes === 1e5) timings.set(url, {
        startTime: 0, transferSize: (method === 'POST' ? 0 : bytes) + 300, requestStart: 0, responseStart: 1,
        responseEnd: bytes === 1e5 ? 2 : bytes ? 2001 : 1,
        connectStart: 0, connectEnd: 0, secureConnectionStart: 0, nextHopProtocol: 'h2',
      });
      return { done: true };
    } };
    return { ok: true, headers: { get: () => null }, body: { getReader: () => reader } };
  });
  class Engine extends CloudflareEngine {
    constructor(config) {
      // Exclude side probes and result logging from this deterministic network mock.
      super({ ...config, measureDownloadLoadedLatency: false, measureUploadLoadedLatency: false, logAimApiUrl: null });
    }
  }
  return { Engine, requests };
};

const runToEnd = (t, network) => {
  const { Engine, requests } = mockNetwork(t, network);
  const session = createSpeedTestSession(Engine, packages());
  t.after(() => session.destroy());
  const errors = [];
  session.onError = (error) => errors.push(error);
  return new Promise((resolve) => {
    session.onFinish = (results, failure) => resolve({ results, failure, errors, requests, session });
    session.play();
  });
};

test('installed CF engine: one lost ping or transfer leaves a valid result', { timeout: 5000 }, async (t) => {
  // Requests: 2 preview pings, the preview download, 30 pings, 4 downloads, 4 uploads.
  for (const lost of [0, 10, 34, 38]) {
    await t.test(`request ${lost}`, async (sub) => {
      const { results, failure, errors, requests } = await runToEnd(sub, { failing: (request, index) => index === lost });
      assert.equal(failure, null);
      assert.equal(errors.length, 1);
      assert.equal(requests.length, 41);
      const points = [results.getUnloadedLatencyPoints(), results.getDownloadBandwidthPoints(), results.getUploadBandwidthPoints()];
      const lostIn = { 10: 0, 34: 1, 38: 2 }[lost];
      assert.deepEqual(points.map((list) => list.length), [30, 4, 4].map((count, i) => (i === lostIn ? count - 1 : count)));
    });
  }
});

test('installed CF engine: one type without a sample fails the run at its end', { timeout: 5000 }, async (t) => {
  const cases = [
    ['latency', ({ bytes }, index) => bytes === 0 && index > 2, 30],
    ['download', ({ bytes }) => bytes === 50e6, 4],
    ['upload', ({ method }) => method === 'POST', 4],
  ];
  for (const [type, failing, count] of cases) {
    await t.test(type, async (sub) => {
      const { failure, errors, requests } = await runToEnd(sub, { failing });
      assert.match(failure, new RegExp(`^no ${type} samples; last error: Connection error while measuring ${type}`));
      assert.equal(errors.length, count);
      assert.equal(requests.length, 41);
    });
  }
});

test('installed CF engine: a total outage fails in the preview', { timeout: 5000 }, async (t) => {
  const { failure, requests, session } = await runToEnd(t, { failing: () => true });
  assert.match(failure, /^preview: no download samples; last error: Connection error while measuring download/);
  assert.equal(requests.length, 3);
  assert.equal(session.isProbe, true);
});

test('installed CF engine: a fatal error sets raw.error and is the verdict', { timeout: 5000 }, async (t) => {
  const { results, failure, errors } = await runToEnd(t, { resourceTiming: false });
  assert.match(results.raw.error, /No resource timing entries/);
  assert.equal(failure, results.raw.error);
  assert.deepEqual(errors, [failure]);
});

test('installed CF engine delivers a fast preview and all selected formal requests', async (t) => {
  const { Engine, requests } = mockNetwork(t);
  const session = createSpeedTestSession(Engine, packages());
  t.after(() => session.destroy());
  const phases = [];
  session.onPhaseChange = phase => phases.push(phase);
  let previewSpeed;
  session.onResultsChange = () => {
    if (session.isProbe) previewSpeed = getSpeedTestLiveValues(session.results).downloadSpeed ?? previewSpeed;
  };
  const result = await new Promise((resolve, reject) => {
    session.onFinish = resolve;
    session.onError = reject;
    session.play();
  });
  assert(previewSpeed > 0, 'a sub-10ms preview still provides a reading');
  assert.deepEqual(phases, ['probe', 'probe', 'latency', 'download', 'upload']);
  assert.deepEqual(requests.slice(0, 3).map(item => item.bytes), [0, 0, 1e5]);
  assert.equal(requests.filter(item => item.bytes === 0).length, 32);
  assert.equal(requests.filter(item => item.bytes === 50e6).length, 4);
  assert.equal(requests.filter(item => item.bytes === 15e6).length, 4);
  assert.equal(result.getUnloadedLatencyPoints().length, 30);
  assert.equal(result.getDownloadBandwidthPoints().length, 4);
  assert(result.getDownloadBandwidth() / 1e6 < previewSpeed, 'the final result excludes the preview');
  // 1x100KB probe + 4x50MB download + 4x15MB upload, each carrying 300B mock wire overhead.
  assert.equal(
    session.getTransferredBytes(),
    (1e5 + 300) + 4 * (50e6 + 300) + 4 * (15e6 + 300),
  );
});

test('computeCloudSyncScore mirrors Cloudflare AIM streaming formula using upload bandwidth', () => {
  const probeStreaming = (summary) => {
    const engine = new CloudflareEngine({ autoStart: false, logAimApiUrl: null });
    engine.results.getSummary = () => summary;
    return engine.results.getScores().streaming;
  };

  const cases = [
    { latency: 8, bw: 150e6, downLoadedLatency: 14, upLoadedLatency: 16, packetLoss: 0 },
    { latency: 18, bw: 15e6, downLoadedLatency: 45, upLoadedLatency: 55, packetLoss: 0 },
    { latency: 65, bw: 0.8e6, downLoadedLatency: 140, upLoadedLatency: 210, packetLoss: 0 },
    { latency: 32, bw: 60e6, downLoadedLatency: 60, upLoadedLatency: 90, packetLoss: 0.02 },
  ];

  for (const c of cases) {
    const cfStreaming = probeStreaming({
      latency: c.latency,
      download: c.bw,
      downLoadedLatency: c.downLoadedLatency,
      upLoadedLatency: c.upLoadedLatency,
      packetLoss: c.packetLoss,
    });
    const cloudSync = computeCloudSyncScore({
      latency: c.latency,
      upload: c.bw,
      downLoadedLatency: c.downLoadedLatency,
      upLoadedLatency: c.upLoadedLatency,
      packetLoss: c.packetLoss,
    });
    assert.deepEqual(cloudSync, cfStreaming);
  }

  // Asymmetric cable differentiates upload cloudSync from faster download streaming.
  const asymmetricUpload = computeCloudSyncScore({
    latency: 18, upload: 12e6, downLoadedLatency: 45, upLoadedLatency: 55, packetLoss: 0,
  });
  assert.equal(asymmetricUpload.classificationName, 'average');
  assert.equal(computeCloudSyncScore({ latency: 0, upload: 50e6 }), null);
});

test('session tracks active duration without paused intervals and sums transferred bytes across probe + formal runs', () => {
  let currentNow = 1000;
  const engines = [];
  class Engine {
    constructor(config) {
      this.config = config;
      this.results = { raw: {} };
      engines.push(this);
    }
    play() {}
    pause() {}
    finish() { this.onFinish(this.results); }
  }

  const session = createSpeedTestSession(Engine, packages(), { now: () => currentNow });
  session.play(); // active starts at 1000ms

  // Probe downloads 100 KB (100,300 wire bytes) and finishes at 1400ms (+400ms active).
  engines[0].results.raw.download = {
    results: { 1e5: { timings: [{ transferSize: 100_300 }] } },
  };
  currentNow = 1400;
  engines[0].finish();
  assert.equal(session.getActiveDurationMs(), 400);
  assert.equal(session.getTransferredBytes(), 100_300);

  // Formal run progresses for 4000ms, then pauses at 5400ms (+4000ms -> 4400ms active).
  currentNow = 5400;
  session.pause();
  assert.equal(session.getActiveDurationMs(), 4400);

  // User stays paused for 45 seconds — paused wall time must not count.
  currentNow = 50_400;
  assert.equal(session.getActiveDurationMs(), 4400);

  // Resume at 50,400ms and finish 8,500ms later (total active = 12,900ms).
  session.play();
  engines[1].results.raw = {
    download: {
      results: {
        50e6: { timings: [{ transferSize: 50_000_400 }, { transferSize: 0 }] },
      },
    },
    upload: {
      results: {
        15e6: { timings: [{ transferSize: 300 }] },
      },
    },
  };
  currentNow = 58_900;
  engines[1].finish();

  assert.equal(session.getActiveDurationMs(), 12_900);
  assert.equal(session.getTransferredBytes(), 100_300 + 50_000_400 + 50_000_000 + 15_000_300);
  assert.equal(sumSpeedTestTransferredBytes({}), 0);
  assert.equal(sumSpeedTestTransferredBytes({
    download: {
      parallelResults: {
        2: { 25e6: { bytes: 25e6, timings: [{ transferSize: 25_000_100 }, { transferSize: 0 }] } },
      },
    },
    upload: {
      parallelResults: {
        2: { 10e6: { bytes: 10e6, timings: [{ transferSize: 200 }] } },
      },
    },
  }), 25_000_100 + 25_000_000 + 10_000_200);

  assert.equal(formatTransferredBytes(0), '-');
  assert.equal(formatTransferredBytes(512_000), '512 KB');
  assert.equal(formatTransferredBytes(65_140_000), '65.1 MB');
  assert.equal(formatTransferredBytes(260_100_000), '260 MB');
  assert.equal(formatTransferredBytes(1_060_000_000), '1.06 GB');
});
