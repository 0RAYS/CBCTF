import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { mountHook, notices } from './helpers/pollingHookHarness.js';
import { dispatched, exchanges, navigations, setQuery, user } from './helpers/oauthCallbackHarness.js';

const helperURL = new URL('./helpers/pollingHookHarness.js', import.meta.url).href;
const stubURL = new URL('./helpers/oauthCallbackHarness.js', import.meta.url).href;
const loader = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (/\/useOAuthCallback\.js$/.test(context.parentURL ?? '')) {
      if (['react', 'react-i18next', '@/utils/toast'].includes(specifier)) {
        return { url: helperURL, shortCircuit: true };
      }
      return { url: stubURL, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});
const { default: useOAuthCallback } = await import('@/components/features/Auth/useOAuthCallback.js');
loader.deregister();

const reset = () => {
  navigations.length = 0;
  exchanges.length = 0;
  dispatched.length = 0;
  notices.length = 0;
  user.hasAdminAccess = false;
  setQuery('code=one-time-code');
};

test('the code is exchanged once even when StrictMode remounts the effect', async (t) => {
  reset();
  const host = mountHook(() => useOAuthCallback());
  t.after(() => host.unmount());

  await host.flush();
  host.remount();
  await host.flush();
  assert.equal(exchanges.length, 1);
  assert.equal(exchanges[0].code, 'one-time-code');

  exchanges[0].resolve({ code: 200 });
  await host.flush();
  assert.equal(host.value, 'success');
  assert.deepEqual(dispatched, ['fetchUserInfo', 'fetchAccessibleRoutes']);
  assert.deepEqual(navigations, ['/games']);
  assert.equal(notices.at(-1).color, 'success');
});

test('an administrator lands on the dashboard', async (t) => {
  reset();
  user.hasAdminAccess = true;
  const host = mountHook(() => useOAuthCallback());
  t.after(() => host.unmount());

  await host.flush();
  exchanges[0].resolve({ code: 200 });
  await host.flush();
  assert.deepEqual(navigations, ['/admin/dashboard']);
});

test('a rejected exchange shows the error and redirects to the login page', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  reset();
  const host = mountHook(() => useOAuthCallback());
  t.after(() => host.unmount());

  await host.flush();
  exchanges[0].reject(new Error('provider is down'));
  await host.flush();
  assert.equal(host.value, 'error');
  assert.equal(notices.at(-1).color, 'danger');
  assert.equal(notices.at(-1).description, 'provider is down');
  assert.deepEqual(navigations, []);

  t.mock.timers.tick(2000);
  await host.flush();
  assert.deepEqual(navigations, ['/login']);
});

test('unmounting cancels the pending redirect', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  reset();
  const host = mountHook(() => useOAuthCallback());

  await host.flush();
  exchanges[0].resolve({ code: 500 });
  await host.flush();
  assert.equal(host.value, 'error');

  host.unmount();
  t.mock.timers.tick(2000);
  await host.flush();
  assert.deepEqual(navigations, []);
});

test('a remount after a failure schedules the redirect again', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  reset();
  const host = mountHook(() => useOAuthCallback());
  t.after(() => host.unmount());

  await host.flush();
  exchanges[0].resolve({ code: 500 });
  await host.flush();
  assert.equal(host.value, 'error');

  host.remount();
  t.mock.timers.tick(2000);
  await host.flush();
  assert.deepEqual(navigations, ['/login']);
});

test('a callback without a code never asks for a token', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  reset();
  setQuery('');
  const host = mountHook(() => useOAuthCallback());
  t.after(() => host.unmount());

  await host.flush();
  assert.equal(exchanges.length, 0);
  assert.equal(host.value, 'error');
  assert.equal(notices.at(-1).description, 'oauth.callback.tokenMissing');
});

test('an error reported by the provider skips the exchange', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  reset();
  setQuery('error=access_denied');
  const host = mountHook(() => useOAuthCallback());
  t.after(() => host.unmount());

  await host.flush();
  assert.equal(exchanges.length, 0);
  assert.equal(host.value, 'error');
  assert.equal(notices.at(-1).description, 'oauth.callback.errorWithReason');
});

test('a response that arrives after unmount is dropped', async (t) => {
  reset();
  const host = mountHook(() => useOAuthCallback());

  await host.flush();
  host.unmount();
  exchanges[0].resolve({ code: 200 });
  await host.flush();
  assert.equal(host.lateUpdates, 0);
  assert.deepEqual(navigations, []);
  assert.deepEqual(notices, []);
});
