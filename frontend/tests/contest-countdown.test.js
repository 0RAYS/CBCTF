import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { mountWithClock } from './helpers/pollingHookHarness.js';

const helperURL = new URL('./helpers/pollingHookHarness.js', import.meta.url).href;
const loader = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (/\/(useCountdownUnits|useContestRemaining)\.js$/.test(context.parentURL ?? '')) {
      if (specifier === 'react') return { url: helperURL, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});
const { default: useCountdownUnits, splitRemaining } = await import(
  '@/components/features/CTFGame/Challenges/hooks/useCountdownUnits.js'
);
const { default: useContestRemaining } = await import('@/components/features/CTFGame/useContestRemaining.js');
loader.deregister();

const ZERO = { days: 0, hours: 0, minutes: 0, seconds: 0 };

test('remaining time splits into days, hours, minutes and seconds', () => {
  assert.deepEqual(splitRemaining(2 * 24 * 3600 * 1000 + 3 * 3600 * 1000 + 4 * 60 * 1000 + 5000), {
    days: 2,
    hours: 3,
    minutes: 4,
    seconds: 5,
  });
  assert.deepEqual(splitRemaining(0), ZERO);
});

test('the start countdown reaches zero and stops', async (t) => {
  const { host, created, cleared } = mountWithClock(t, (now) => {
    const startTime = new Date(now + 2000);
    return () => useCountdownUnits(startTime);
  });
  await host.flush();
  assert.deepEqual(host.value, { ...ZERO, seconds: 2 });

  t.mock.timers.tick(1000);
  await host.flush();
  assert.deepEqual(host.value, { ...ZERO, seconds: 1 });

  t.mock.timers.tick(1000);
  await host.flush();
  assert.deepEqual(host.value, ZERO);
  assert.deepEqual(cleared, created);

  t.mock.timers.tick(10000);
  await host.flush();
  assert.deepEqual(host.value, ZERO);
});

test('a start time in the past shows zero', async (t) => {
  const { host, cleared, created } = mountWithClock(t, (now) => {
    const startTime = new Date(now - 5000);
    return () => useCountdownUnits(startTime);
  });
  await host.flush();
  assert.deepEqual(host.value, ZERO);
  assert.deepEqual(cleared, created);
});

test('the remaining contest time reports expiry once and stops', async (t) => {
  let expired = 0;
  const { host, created, cleared } = mountWithClock(t, (now) => () =>
    useContestRemaining(new Date(now + 2000).toISOString(), () => {
      expired += 1;
    })
  );
  await host.flush();
  assert.equal(host.value, 2);

  t.mock.timers.tick(1000);
  await host.flush();
  assert.equal(host.value, 1);
  assert.equal(expired, 0);

  t.mock.timers.tick(1000);
  await host.flush();
  assert.equal(host.value, 0);
  assert.equal(expired, 1);
  assert.deepEqual(cleared, created);

  t.mock.timers.tick(10000);
  await host.flush();
  assert.equal(expired, 1);
});

test('an already ended contest reports expiry once on mount', (t) => {
  let expired = 0;
  const { host } = mountWithClock(t, (now) => () =>
    useContestRemaining(new Date(now - 1000).toISOString(), () => {
      expired += 1;
    })
  );
  assert.equal(host.value, 0);
  assert.equal(expired, 1);
});
