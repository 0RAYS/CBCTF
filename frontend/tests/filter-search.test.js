import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { mountHook } from './helpers/pollingHookHarness.js';

const helperURL = new URL('./helpers/pollingHookHarness.js', import.meta.url).href;
const loader = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (/\/useFilterSearch\.js$/.test(context.parentURL ?? '')) {
      if (specifier === 'react') return { url: helperURL, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});
const { default: useFilterSearch } = await import('@/components/features/Admin/useFilterSearch.js');
loader.deregister();

// The hook listens on the document to clear a list when the click lands outside its container.
const listeners = {};
globalThis.document = {
  addEventListener: (type, handler) => {
    listeners[type] = handler;
  },
  removeEventListener: (type) => {
    delete listeners[type];
  },
};

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function setup(t, search) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const errors = [];
  const host = mountHook(() => useFilterSearch({ keys: ['users', 'teams'], search, onError: (error, key) => errors.push({ error, key }) }));
  t.after(() => host.unmount());
  return { host, errors };
}

test('a search runs after the debounce and stores its list', async (t) => {
  const calls = [];
  const { host } = setup(t, (keyword, key) => {
    calls.push([key, keyword]);
    return Promise.resolve([{ id: 1 }]);
  });

  host.value.onSearch('users', '  alice ');
  await host.flush();
  assert.deepEqual(calls, []);
  assert.equal(host.value.loading.users, false);

  t.mock.timers.tick(300);
  await host.flush();
  assert.deepEqual(calls, [['users', 'alice']]);
  assert.deepEqual(host.value.results.users, [{ id: 1 }]);
  assert.equal(host.value.loading.users, false);
  assert.deepEqual(host.value.results.teams, []);
});

test('an empty keyword asks for nothing', async (t) => {
  const calls = [];
  const { host } = setup(t, (key, keyword) => {
    calls.push([key, keyword]);
    return Promise.resolve([]);
  });

  host.value.onSearch('users', '   ');
  t.mock.timers.tick(300);
  await host.flush();
  assert.deepEqual(calls, []);
});

test('a newer search of the same list drops the earlier response', async (t) => {
  const pending = [];
  const { host } = setup(t, () => {
    const request = deferred();
    pending.push(request);
    return request.promise;
  });

  host.value.onSearch('users', 'a');
  t.mock.timers.tick(300);
  await host.flush();
  host.value.onSearch('users', 'ab');
  t.mock.timers.tick(300);
  await host.flush();
  assert.equal(pending.length, 2);

  pending[1].resolve([{ id: 2 }]);
  await host.flush();
  pending[0].resolve([{ id: 1 }]);
  await host.flush();
  assert.deepEqual(host.value.results.users, [{ id: 2 }]);
  assert.equal(host.value.loading.users, false);
});

test('clearing the list drops the pending response', async (t) => {
  const pending = [];
  const { host } = setup(t, () => {
    const request = deferred();
    pending.push(request);
    return request.promise;
  });

  host.value.onSearch('users', 'alice');
  t.mock.timers.tick(300);
  await host.flush();
  assert.equal(host.value.loading.users, true);

  host.value.clearResults('users');
  await host.flush();
  assert.equal(host.value.loading.users, false);

  pending[0].resolve([{ id: 1 }]);
  await host.flush();
  assert.deepEqual(host.value.results.users, []);
});

test('a click outside the container clears its list only', async (t) => {
  const { host } = setup(t, () => Promise.resolve([{ id: 1 }]));

  host.value.containers.users.current = { contains: (target) => target === 'inside-users' };
  host.value.containers.teams.current = { contains: (target) => target === 'inside-teams' };
  host.value.onSearch('users', 'alice');
  host.value.onSearch('teams', 'team');
  t.mock.timers.tick(300);
  await host.flush();
  assert.deepEqual(host.value.results.users, [{ id: 1 }]);
  assert.deepEqual(host.value.results.teams, [{ id: 1 }]);

  listeners.mousedown({ target: 'inside-users' });
  await host.flush();
  assert.deepEqual(host.value.results.users, [{ id: 1 }]);
  assert.deepEqual(host.value.results.teams, []);
});

test('a failing search reports the error once and stops loading', async (t) => {
  const { host, errors } = setup(t, () => Promise.reject(new Error('offline')));

  host.value.onSearch('teams', 'team');
  t.mock.timers.tick(300);
  await host.flush();
  assert.deepEqual(errors, [{ error: new Error('offline'), key: 'teams' }]);
  assert.equal(host.value.loading.teams, false);
  assert.deepEqual(host.value.results.teams, []);
});

test('a response that arrives after unmount is dropped', async (t) => {
  const pending = [];
  const { host } = setup(t, () => {
    const request = deferred();
    pending.push(request);
    return request.promise;
  });

  host.value.onSearch('users', 'alice');
  t.mock.timers.tick(300);
  await host.flush();
  host.unmount();
  pending[0].resolve([{ id: 1 }]);
  await host.flush();
  assert.equal(host.lateUpdates, 0);
});

test('unmounting cancels a search that has not run yet', (t) => {
  const calls = [];
  const { host } = setup(t, (key, keyword) => {
    calls.push([key, keyword]);
    return Promise.resolve([]);
  });

  host.value.onSearch('users', 'alice');
  host.unmount();
  t.mock.timers.tick(300);
  assert.deepEqual(calls, []);
});
