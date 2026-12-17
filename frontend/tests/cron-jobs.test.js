import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { transformWithOxc } from 'vite';
import { mountHook, notices } from '#tests/helpers/pollingHookHarness.js';
import { calls, findElement, polls } from '#tests/helpers/adminPageHarness.js';

const pageURL = new URL('../src/pages/admin/CronJobs.jsx', import.meta.url).href;
const helperURL = import.meta.resolve('#tests/helpers/adminPageHarness.js');
const { code } = await transformWithOxc(await readFile(new URL(pageURL), 'utf8'), 'CronJobs.jsx', {
  jsx: { runtime: 'automatic' },
});
const stubbed = [
  'react',
  'react-i18next',
  '@tabler/icons-react',
  '@/utils/toast',
  '@/components/common',
  '@/api/admin/cronjob',
  '@/utils/visiblePolling.js',
];
const loader = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (context.parentURL === pageURL) {
      if (stubbed.includes(specifier)) return { url: helperURL, shortCircuit: true };
      if (['@/components/common/Checkbox', '@/components/common/ConfirmModal'].includes(specifier)) {
        return { url: `stub:${specifier.split('/').pop()}`, shortCircuit: true };
      }
    }
    if (specifier === 'react' && /\/src\/hooks\//.test(context.parentURL ?? '')) {
      return { url: helperURL, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === pageURL) return { format: 'module', source: code, shortCircuit: true };
    if (url.startsWith('stub:')) {
      return { format: 'module', source: `export default ${JSON.stringify(url.slice(5))};`, shortCircuit: true };
    }
    return nextLoad(url, context);
  },
});
const { default: CronJobs } = await import(pageURL);
loader.deregister();

const cronJob = (id, overrides = {}) => ({
  id,
  name: `job-${id}`,
  description: '',
  schedule: 3600,
  run_on_start: false,
  running: false,
  success: 1,
  failure: 0,
  success_last: '2026-01-02T03:04:05Z',
  failure_last: null,
  ...overrides,
});

const reset = () => {
  calls.length = 0;
  notices.length = 0;
  polls.length = 0;
};

const loaded = async (host, data = { cronjobs: [cronJob(1)], count: 1 }) => {
  await host.flush();
  calls[0].resolve({ code: 200, data });
  await host.flush();
};

const list = (host) => findElement(host.value, (item) => item.type === 'List');
const saveButton = (host) => {
  const { footer } = findElement(host.value, (item) => item.type === 'Modal').props;
  return findElement(footer, (item) => item.type === 'Button' && item.props.variant === 'primary');
};
const confirmModal = (host) => findElement(host.value, (item) => item.type === 'ConfirmModal');

test('the page lists the cron jobs of the first page', async (t) => {
  reset();
  const host = mountHook(() => CronJobs());
  t.after(() => host.unmount());

  await loaded(host);
  assert.deepEqual(calls[0].args, [{ limit: 20, offset: 0 }]);
  assert.deepEqual(
    list(host).props.data.map((job) => job.id),
    [1]
  );
  assert.equal(list(host).props.loading, false);
});

test('a response for a previous page never replaces the current page', async (t) => {
  reset();
  const host = mountHook(() => CronJobs());
  t.after(() => host.unmount());
  await loaded(host, { cronjobs: [cronJob(1)], count: 40 });

  findElement(host.value, (item) => item.type === 'Pagination').props.onChange(2);
  await host.flush();
  assert.deepEqual(calls[1].args, [{ limit: 20, offset: 20 }]);

  calls[1].resolve({ code: 200, data: { cronjobs: [cronJob(21)], count: 40 } });
  await host.flush();
  calls[0].resolve({ code: 200, data: { cronjobs: [cronJob(1)], count: 40 } });
  await host.flush();
  assert.deepEqual(
    list(host).props.data.map((job) => job.id),
    [21]
  );
});

test('a list response that arrives after unmount is dropped', async (t) => {
  reset();
  const host = mountHook(() => CronJobs());

  await host.flush();
  host.unmount();
  calls[0].resolve({ code: 200, data: { cronjobs: [cronJob(1)], count: 1 } });
  await host.flush();
  assert.equal(host.lateUpdates, 0);
  assert.deepEqual(notices, []);
});

test('a failed list response that arrives after unmount is dropped', async (t) => {
  reset();
  const host = mountHook(() => CronJobs());

  await host.flush();
  host.unmount();
  calls[0].reject(new Error('offline'));
  await host.flush();
  assert.equal(host.lateUpdates, 0);
  assert.deepEqual(notices, []);
});

test('an update that completes after unmount neither closes the modal nor reloads', async (t) => {
  reset();
  const host = mountHook(() => CronJobs());
  await loaded(host);

  list(host).props.onRowClick(cronJob(1));
  await host.flush();
  findElement(host.value, (item) => item.type === 'Input' && item.props.type === 'number').props.onChange({
    target: { value: '2' },
  });
  await host.flush();
  saveButton(host).props.onClick();
  await host.flush();
  assert.deepEqual(
    calls.map((call) => call.name),
    ['getCronJobList', 'updateCronJob']
  );
  assert.deepEqual(calls[1].args, [1, { schedule: 7200 }]);

  host.unmount();
  calls[1].resolve({ code: 200, data: {} });
  await host.flush();
  assert.equal(host.lateUpdates, 0);
  assert.deepEqual(notices, []);
  assert.equal(calls.length, 2);
});

test('a run that completes after unmount neither notifies nor reloads', async (t) => {
  reset();
  const host = mountHook(() => CronJobs());
  await loaded(host);

  list(host).props.getRowActions(cronJob(1))[0].onClick();
  await host.flush();
  confirmModal(host).props.onConfirm();
  await host.flush();
  assert.deepEqual(
    calls.map((call) => call.name),
    ['getCronJobList', 'runCronJob']
  );

  host.unmount();
  calls[1].resolve({ code: 200, data: {} });
  await host.flush();
  assert.equal(host.lateUpdates, 0);
  assert.deepEqual(notices, []);
  assert.equal(calls.length, 2);
});

test('a successful run notifies and reloads the list in the background', async (t) => {
  reset();
  const host = mountHook(() => CronJobs());
  t.after(() => host.unmount());
  await loaded(host);

  list(host).props.getRowActions(cronJob(1))[0].onClick();
  await host.flush();
  confirmModal(host).props.onConfirm();
  await host.flush();
  calls[1].resolve({ code: 200, data: {} });
  await host.flush();
  assert.equal(notices.at(-1).color, 'success');
  assert.deepEqual(
    calls.map((call) => call.name),
    ['getCronJobList', 'runCronJob', 'getCronJobList']
  );
  assert.equal(list(host).props.loading, false);
});

test('a running job is polled until it stops', async (t) => {
  reset();
  const host = mountHook(() => CronJobs());
  t.after(() => host.unmount());
  await loaded(host, { cronjobs: [cronJob(1, { running: true })], count: 1 });
  assert.equal(polls.length, 1);

  polls[0].task();
  await host.flush();
  assert.equal(calls.length, 2);

  calls[1].resolve({ code: 200, data: { cronjobs: [cronJob(1)], count: 1 } });
  await host.flush();
  assert.equal(polls[0].stopped, true);
});
