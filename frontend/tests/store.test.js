import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { api } from './helpers/storeHarness.js';
import { DEFAULT_BRANDING } from '@/config/branding.js';

const stubURL = new URL('./helpers/storeHarness.js', import.meta.url).href;
const loader = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (/\/src\/store\//.test(context.parentURL ?? '')) {
      if (['@/api/user', '@/api/branding', '@/api/settings.js'].includes(specifier)) {
        return { url: stubURL, shortCircuit: true };
      }
    }
    return nextResolve(specifier, context);
  },
});
const { store } = await import('@/store/index.js');
const { default: userReducer, fetchUserInfo, fetchAccessibleRoutes } = await import('@/store/user.js');
const { default: brandingReducer, fetchBranding } = await import('@/store/branding.js');
const { default: publicConfigReducer, fetchPublicConfig } = await import('@/store/settings.js');
loader.deregister();

// The logout reducer clears the remembered user type from the browser storage.
globalThis.localStorage = { removeItem() {} };

async function run(thunk, reducer) {
  const actions = [];
  await thunk((action) => {
    actions.push(action);
    return action;
  });
  return { actions, state: actions.reduce(reducer, reducer(undefined, { type: '@@init' })) };
}

test('the store carries only the slices the app reads', () => {
  assert.deepEqual(Object.keys(store.getState()), ['user', 'branding', 'publicConfig']);
});

test('the user slice keeps no field no selector reads', () => {
  assert.deepEqual(Object.keys(userReducer(undefined, { type: '@@init' })).sort(), [
    'hasAdminAccess',
    'hasUserAccess',
    'initialized',
    'isAuthenticated',
    'loading',
    'routes',
    'user',
  ]);
});

test('the branding slice keeps only the branding data', () => {
  assert.deepEqual(Object.keys(brandingReducer(undefined, { type: '@@init' })), ['data']);
});

test('the public config slice keeps only the config data', () => {
  assert.deepEqual(Object.keys(publicConfigReducer(undefined, { type: '@@init' })), ['data']);
});

test('fetching the user info stores the user and stops loading', async () => {
  api.userInfo = () => Promise.resolve({ code: 200, data: { id: 7, name: 'alice' } });
  const { state } = await run(fetchUserInfo(), userReducer);
  assert.deepEqual(state.user, { id: 7, name: 'alice' });
  assert.equal(state.isAuthenticated, true);
  assert.equal(state.loading, false);
});

test('a failed user info request logs the user out without recording an error', async () => {
  api.userInfo = () => Promise.reject(new Error('offline'));
  const { actions, state } = await run(fetchUserInfo(), userReducer);
  assert.deepEqual(
    actions.map((action) => action.type),
    ['user/setLoading', 'user/logout', 'user/setLoading']
  );
  assert.equal(state.isAuthenticated, false);
  assert.equal(state.user, null);
});

test('fetching the routes derives the access flags', async () => {
  api.routes = () => Promise.resolve({ code: 200, data: ['GET /admin/users', 'GET /contests/:contestID/challenges'] });
  const { state } = await run(fetchAccessibleRoutes(), userReducer);
  assert.equal(state.hasAdminAccess, true);
  assert.equal(state.hasUserAccess, true);
});

test('a successful branding fetch merges the response into the defaults', async () => {
  api.branding = () => Promise.resolve({ code: 200, data: { site_name: { zh_cn: '站点', en: 'Site' } } });
  const { actions, state } = await run(fetchBranding(), brandingReducer);
  assert.deepEqual(
    actions.map((action) => action.type),
    ['branding/setBranding']
  );
  assert.deepEqual(state.data.site_name, { zh_cn: '站点', en: 'Site' });
  assert.deepEqual(state.data.admin_name, { zh_cn: 'DASHBOARD', en: 'DASHBOARD' });
});

test('a failed branding request changes nothing', async () => {
  api.branding = () => Promise.reject(new Error('offline'));
  const { actions, state } = await run(fetchBranding(), brandingReducer);
  assert.deepEqual(actions, []);
  assert.deepEqual(state.data, DEFAULT_BRANDING);
});

test('a successful public config fetch merges the response into the defaults', async () => {
  api.publicConfig = () => Promise.resolve({ code: 200, data: { version: 'v0.5.0', registration_enabled: true } });
  const { actions, state } = await run(fetchPublicConfig(), publicConfigReducer);
  assert.deepEqual(
    actions.map((action) => action.type),
    ['publicConfig/setPublicConfig']
  );
  assert.deepEqual(state.data, { registration_enabled: true, version: 'v0.5.0', commit: '' });
});

test('a failed public config request changes nothing', async () => {
  api.publicConfig = () => Promise.reject(new Error('offline'));
  const { actions, state } = await run(fetchPublicConfig(), publicConfigReducer);
  assert.deepEqual(actions, []);
  assert.deepEqual(state.data, { registration_enabled: false, version: '', commit: '' });
});
