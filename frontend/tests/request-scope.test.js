import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { mountHook } from './helpers/pollingHookHarness.js';

const helperURL = new URL('./helpers/pollingHookHarness.js', import.meta.url).href;
const loader = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (/\/useRequestScope\.js$/.test(context.parentURL ?? '')) {
      if (specifier === 'react') return { url: helperURL, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});
const { default: useRequestScope } = await import('@/hooks/useRequestScope.js');
loader.deregister();

test('only the newest request of a scope may write state', () => {
  const host = mountHook(() => useRequestScope());
  const scope = host.value;

  const first = scope.begin();
  const second = scope.begin();

  assert.equal(scope.isCurrent(second), true);
  assert.equal(scope.isCurrent(first), false);
});

test('a scope keeps its generation across renders', () => {
  const host = mountHook(() => useRequestScope());
  const scope = host.value;
  const request = scope.begin();

  host.render();
  assert.equal(host.value.isCurrent(request), true);
  assert.equal(host.value.begin(), request + 1);
});

test('an unmounted scope rejects its in-flight requests', () => {
  const host = mountHook(() => useRequestScope());
  const scope = host.value;
  const request = scope.begin();

  host.unmount();
  assert.equal(scope.isCurrent(request), false);
});
