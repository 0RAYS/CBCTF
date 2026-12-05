import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { mountHook, notices } from './helpers/pollingHookHarness.js';
import { requests } from './helpers/homeStatsHarness.js';

const helperURL = new URL('./helpers/pollingHookHarness.js', import.meta.url).href;
const statsURL = new URL('./helpers/homeStatsHarness.js', import.meta.url).href;
const loader = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (/\/useHomeStats\.js$/.test(context.parentURL ?? '')) {
      if (['react', 'react-i18next', '@/utils/toast'].includes(specifier)) {
        return { url: helperURL, shortCircuit: true };
      }
      if (specifier === '@/api/stats.js') return { url: statsURL, shortCircuit: true };
    }
    if (specifier === 'react' && /\/src\/hooks\//.test(context.parentURL ?? '')) {
      return { url: helperURL, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});
const { default: useHomeStats } = await import('@/components/features/Home/useHomeStats.js');
loader.deregister();

const payload = {
  code: 200,
  data: {
    stats: [{ label: 'users', value: 12 }],
    leaderboard: [{ username: 'alice' }],
    upcoming: [{ name: 'Spring', start: '2026-03-01T00:00:00Z', duration: 7200, users: 3, teams: 1, picture: 'p.png' }],
  },
};

test('the hook loads the home statistics and maps the upcoming contests', async (t) => {
  requests.length = 0;
  notices.length = 0;
  const host = mountHook(() => useHomeStats());
  t.after(() => host.unmount());

  await host.flush();
  assert.equal(requests.length, 1);
  assert.equal(host.value.loading, true);

  requests[0].resolve(payload);
  await host.flush();
  assert.equal(host.value.loading, false);
  assert.deepEqual(host.value.stats, payload.data.stats);
  assert.deepEqual(host.value.leaderboard, payload.data.leaderboard);
  assert.deepEqual(host.value.upcomingContests, [
    {
      title: 'Spring',
      date: new Date('2026-03-01T00:00:00Z').toLocaleDateString(),
      duration: '2h',
      registrations: 3,
      teams: 1,
      image: 'p.png',
    },
  ]);
  assert.deepEqual(notices, []);
});

test('a failed request notifies and clears the sections', async (t) => {
  requests.length = 0;
  notices.length = 0;
  const host = mountHook(() => useHomeStats());
  t.after(() => host.unmount());

  await host.flush();
  requests[0].reject(new Error('offline'));
  await host.flush();
  assert.equal(host.value.loading, false);
  assert.deepEqual(host.value.stats, []);
  assert.deepEqual(host.value.leaderboard, []);
  assert.deepEqual(host.value.upcomingContests, []);
  assert.equal(notices.at(-1).color, 'danger');
  assert.equal(notices.at(-1).description, 'offline');
});

test('a response that arrives after unmount is dropped', async (t) => {
  requests.length = 0;
  notices.length = 0;
  const host = mountHook(() => useHomeStats());

  await host.flush();
  host.unmount();
  requests[0].resolve(payload);
  await host.flush();
  assert.equal(host.lateUpdates, 0);
  assert.deepEqual(notices, []);
});

test('a failure that arrives after unmount is dropped', async (t) => {
  requests.length = 0;
  notices.length = 0;
  const host = mountHook(() => useHomeStats());

  await host.flush();
  host.unmount();
  requests[0].reject(new Error('offline'));
  await host.flush();
  assert.equal(host.lateUpdates, 0);
  assert.deepEqual(notices, []);
});
