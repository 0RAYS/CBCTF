import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { mountHook } from './helpers/pollingHookHarness.js';

const helperURL = new URL('./helpers/pollingHookHarness.js', import.meta.url).href;
const loader = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (/\/useCountdown\.js$/.test(context.parentURL ?? '')) {
      if (specifier === 'react') return { url: helperURL, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});
const { default: useCountdown } = await import('@/components/features/CTFGame/Challenges/hooks/useCountdown.js');
loader.deregister();

// 每秒只走一格，定时器从头到尾只建一次。
function withClock(t, render) {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'] });
  const start = Date.now();
  const created = [];
  const cleared = [];
  const setInterval = globalThis.setInterval;
  const clearInterval = globalThis.clearInterval;
  globalThis.setInterval = (...args) => {
    const timer = setInterval(...args);
    created.push(timer);
    return timer;
  };
  globalThis.clearInterval = (timer) => {
    cleared.push(timer);
    return clearInterval(timer);
  };
  t.after(() => {
    globalThis.setInterval = setInterval;
    globalThis.clearInterval = clearInterval;
  });
  const host = mountHook(render);
  t.after(() => host.unmount());
  return { host, created, cleared, start };
}

test('the countdown ticks once per second without rebuilding the interval', async (t) => {
  const { host, created } = withClock(t, () => useCountdown(5, true));
  assert.equal(host.value, 5);

  for (const expected of [4, 3, 2, 1]) {
    t.mock.timers.tick(1000);
    await host.flush();
    assert.equal(host.value, expected);
  }
  assert.equal(created.length, 1);
});

test('the countdown stops at zero', async (t) => {
  const { host, created, cleared } = withClock(t, () => useCountdown(2, true));

  t.mock.timers.tick(2000);
  await host.flush();
  assert.equal(host.value, 0);
  assert.deepEqual(cleared, created);

  t.mock.timers.tick(10000);
  await host.flush();
  assert.equal(host.value, 0);
});

test('a disabled countdown never starts a timer', async (t) => {
  const { host, created } = withClock(t, () => useCountdown(5, false));

  t.mock.timers.tick(5000);
  await host.flush();
  assert.equal(host.value, 5);
  assert.equal(created.length, 0);
});

test('a new remaining time from the server restarts the countdown', async (t) => {
  let seconds = 2;
  const { host, created } = withClock(t, () => useCountdown(seconds, true));

  t.mock.timers.tick(1000);
  await host.flush();
  assert.equal(host.value, 1);

  seconds = 10;
  host.render();
  await host.flush();
  assert.equal(host.value, 10);
  assert.equal(created.length, 2);
});

test('unmounting clears the timer', (t) => {
  const { host, created, cleared } = withClock(t, () => useCountdown(5, true));
  host.unmount();
  assert.deepEqual(cleared, created);
});
