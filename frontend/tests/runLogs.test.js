import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import test from 'node:test';
import {mountHook} from '#tests/helpers/pollingHookHarness.js';
import {requests} from '#tests/helpers/logRequestHarness.js';

const helperURL = import.meta.resolve('#tests/helpers/pollingHookHarness.js');
const requestURL = import.meta.resolve('#tests/helpers/logRequestHarness.js');
const loader = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (/\/useRunLogs\.js$/.test(context.parentURL ?? '')) {
      if (specifier === 'react') return { url: helperURL, shortCircuit: true };
    }
    if (/\/api\/admin\/runLog\.js$/.test(context.parentURL ?? '')) {
      if (specifier === '@/api/request') return { url: requestURL, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});
const { default: useRunLogs } = await import('@/components/features/Admin/workloads/useRunLogs.js');
const {
  getAdminVictimRunLogs,
  getContestVictimRunLogs,
  getAdminChallengeTestRunLogs,
  getAdminGeneratorRunLogs,
  getContestGeneratorRunLogs,
  getAdminVictimRuns,
  getAdminGeneratorRuns,
} = await import('@/api/admin/runLog.js');
loader.deregister();

const startLog = {
  id: 'run-1',
  target: 'victim:12',
  kind: 'victim',
  operation: 'start',
  running: true,
  entries: [{ time: '2026-01-02T03:04:05Z', level: 'info', message: 'creating the victim resources' }],
};

test('every run log wrapper addresses one target', () => {
  requests.length = 0;
  getAdminVictimRunLogs(12);
  getContestVictimRunLogs(3, 12);
  getAdminChallengeTestRunLogs(7);
  getAdminGeneratorRunLogs(5);
  getContestGeneratorRunLogs(3, 5);
  getAdminVictimRuns();
  getAdminGeneratorRuns();
  assert.deepEqual(
    requests.map((item) => item.config.url),
    [
      '/admin/victims/12/run-logs',
      '/admin/contests/3/victims/12/run-logs',
      '/admin/challenges/7/test/run-logs',
      '/admin/generators/5/run-logs',
      '/admin/contests/3/generators/5/run-logs',
      '/admin/victims/run-logs',
      '/admin/generators/run-logs',
    ]
  );
});

test('the hook loads the logs of its target and keeps the running one', async (t) => {
  requests.length = 0;
  const host = mountHook(() => useRunLogs({ fetchLogs: () => getAdminVictimRunLogs(12), reloadKey: 12 }));
  t.after(() => host.unmount());

  await host.flush();
  assert.equal(requests.length, 1);
  assert.equal(requests[0].config.url, '/admin/victims/12/run-logs');

  requests[0].resolve({ code: 200, data: { logs: [startLog] } });
  await host.flush();
  assert.equal(host.value.logs.length, 1);
  assert.equal(host.value.logs[0].operation, 'start');
  assert.equal(host.value.logs[0].entries.length, 1);
});

test('a refresh asks for the logs again', async (t) => {
  requests.length = 0;
  const host = mountHook(() => useRunLogs({ fetchLogs: () => getAdminGeneratorRunLogs(5), reloadKey: 5 }));
  t.after(() => host.unmount());

  await host.flush();
  assert.equal(requests.length, 1);

  host.value.refresh();
  await host.flush();
  assert.equal(requests.length, 2);
  assert.equal(requests[1].config.url, '/admin/generators/5/run-logs');
});

test('a disabled hook asks for nothing', async (t) => {
  requests.length = 0;
  const host = mountHook(() => useRunLogs({ fetchLogs: () => getAdminVictimRuns(), reloadKey: 'runs', enabled: false }));
  t.after(() => host.unmount());

  await host.flush();
  assert.equal(requests.length, 0);
  assert.deepEqual(host.value.logs, []);
});

test('a hook without a target asks for nothing', async (t) => {
  requests.length = 0;
  const host = mountHook(() => useRunLogs({ fetchLogs: () => getAdminVictimRunLogs(undefined), reloadKey: '' }));
  t.after(() => host.unmount());

  await host.flush();
  assert.equal(requests.length, 0);
  assert.deepEqual(host.value.logs, []);
});

test('a response for a previous target never replaces the logs of the current one', async (t) => {
  requests.length = 0;
  let victimId = 12;
  const host = mountHook(() => useRunLogs({ fetchLogs: () => getAdminVictimRunLogs(victimId), reloadKey: victimId }));
  t.after(() => host.unmount());

  await host.flush();
  assert.equal(requests.length, 1);

  victimId = 13;
  host.render();
  await host.flush();
  assert.equal(requests.length, 2);

  requests[1].resolve({ code: 200, data: { logs: [{ ...startLog, id: 'run-13', target: 'victim:13' }] } });
  await host.flush();
  assert.equal(host.value.logs[0].id, 'run-13');

  requests[0].resolve({ code: 200, data: { logs: [startLog] } });
  await host.flush();
  assert.equal(host.value.logs[0].id, 'run-13');
});

test('a response that arrives after the hook was disabled is dropped', async (t) => {
  requests.length = 0;
  let enabled = true;
  const host = mountHook(() => useRunLogs({ fetchLogs: () => getAdminVictimRunLogs(12), reloadKey: 12, enabled }));
  t.after(() => host.unmount());

  await host.flush();
  assert.equal(requests.length, 1);

  enabled = false;
  host.render();
  await host.flush();
  assert.equal(requests.length, 1);

  requests[0].resolve({ code: 200, data: { logs: [startLog] } });
  await host.flush();
  assert.deepEqual(host.value.logs, []);
});

test('polling stops when the hook is disabled', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  requests.length = 0;
  let enabled = true;
  const host = mountHook(() => useRunLogs({ fetchLogs: () => getAdminVictimRunLogs(12), reloadKey: 12, enabled }));
  t.after(() => host.unmount());

  await host.flush();
  requests[0].resolve({ code: 200, data: { logs: [startLog] } });
  await host.flush();

  t.mock.timers.tick(2000);
  await host.flush();
  assert.equal(requests.length, 2);

  enabled = false;
  host.render();
  await host.flush();

  t.mock.timers.tick(2000);
  await host.flush();
  t.mock.timers.tick(2000);
  await host.flush();
  assert.equal(requests.length, 2);
});
