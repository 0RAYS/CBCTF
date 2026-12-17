import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { transformWithOxc } from 'vite';
import { mountHook, notices } from '#tests/helpers/pollingHookHarness.js';
import { calls, dispatched, findElement } from '#tests/helpers/adminPageHarness.js';

const pageURL = new URL('../src/pages/admin/Branding.jsx', import.meta.url).href;
const helperURL = import.meta.resolve('#tests/helpers/adminPageHarness.js');
const { code } = await transformWithOxc(await readFile(new URL(pageURL), 'utf8'), 'Branding.jsx', {
  jsx: { runtime: 'automatic' },
});
const stubbed = [
  'react',
  'react-i18next',
  'react-redux',
  'motion/react',
  '@tabler/icons-react',
  '@/utils/toast',
  '@/components/common',
  '@/store/branding',
  '@/api/admin/branding',
];
const loader = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (context.parentURL === pageURL) {
      if (stubbed.includes(specifier)) return { url: helperURL, shortCircuit: true };
      if (specifier === '@/components/common/Loading') return { url: 'stub:Loading', shortCircuit: true };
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
const { default: BrandingSettings } = await import(pageURL);
loader.deregister();

const saved = { site_name: { zh_cn: '站点', en: 'Site' } };

const reset = () => {
  calls.length = 0;
  dispatched.length = 0;
  notices.length = 0;
};

const loaded = async (host) => {
  await host.flush();
  calls[0].resolve({ code: 200, data: {} });
  await host.flush();
};

const saveButton = (host) => findElement(host.value, (item) => item.type === 'Button' && item.props.variant === 'primary');
const logoInput = (host) => findElement(host.value, (item) => item.type === 'input' && item.props.type === 'file');

test('the page loads the branding and publishes it to the store', async (t) => {
  reset();
  const host = mountHook(() => BrandingSettings());
  t.after(() => host.unmount());

  await host.flush();
  assert.deepEqual(
    calls.map((call) => call.name),
    ['getAdminBranding']
  );
  assert.equal(host.value.type, 'Loading');

  calls[0].resolve({ code: 200, data: saved });
  await host.flush();
  assert.equal(dispatched.length, 1);
  assert.equal(dispatched[0].type, 'branding/set');
  assert.deepEqual(dispatched[0].branding.site_name, saved.site_name);
  assert.equal(saveButton(host).props.loading, false);
});

test('a branding response that arrives after unmount is dropped', async (t) => {
  reset();
  const host = mountHook(() => BrandingSettings());

  await host.flush();
  host.unmount();
  calls[0].resolve({ code: 200, data: saved });
  await host.flush();
  assert.equal(host.lateUpdates, 0);
  assert.deepEqual(dispatched, []);
  assert.deepEqual(notices, []);
});

test('a save that completes after unmount is dropped', async (t) => {
  reset();
  const host = mountHook(() => BrandingSettings());
  await loaded(host);

  saveButton(host).props.onClick();
  await host.flush();
  assert.deepEqual(
    calls.map((call) => call.name),
    ['getAdminBranding', 'updateAdminBranding']
  );

  host.unmount();
  calls[1].resolve({ code: 200, data: saved });
  await host.flush();
  assert.equal(host.lateUpdates, 0);
  assert.deepEqual(notices, []);
});

test('a logo upload that completes after unmount is dropped', async (t) => {
  reset();
  const host = mountHook(() => BrandingSettings());
  await loaded(host);

  logoInput(host).props.onChange({ target: { files: [{ name: 'logo.png' }], value: '' } });
  await host.flush();
  assert.deepEqual(
    calls.map((call) => call.name),
    ['getAdminBranding', 'uploadBrandingLogo']
  );

  host.unmount();
  calls[1].resolve({ code: 200, data: {} });
  await host.flush();
  assert.equal(host.lateUpdates, 0);
  assert.deepEqual(notices, []);
  assert.deepEqual(
    calls.map((call) => call.name),
    ['getAdminBranding', 'uploadBrandingLogo']
  );
});

test('a successful save notifies and keeps the merged branding', async (t) => {
  reset();
  const host = mountHook(() => BrandingSettings());
  t.after(() => host.unmount());
  await loaded(host);
  dispatched.length = 0;

  saveButton(host).props.onClick();
  await host.flush();
  calls[1].resolve({ code: 200, data: saved });
  await host.flush();
  assert.equal(notices.at(-1).color, 'success');
  assert.equal(notices.at(-1).description, 'admin.branding.toast.updateSuccess');
  assert.equal(dispatched.length, 1);
  assert.equal(dispatched[0].type, 'branding/set');
  assert.deepEqual(dispatched[0].branding.site_name, saved.site_name);
  assert.equal(saveButton(host).props.loading, false);
});

test('a successful logo upload reloads the branding and refreshes the store', async (t) => {
  reset();
  const host = mountHook(() => BrandingSettings());
  t.after(() => host.unmount());
  await loaded(host);
  dispatched.length = 0;

  logoInput(host).props.onChange({ target: { files: [{ name: 'logo.png' }], value: '' } });
  await host.flush();
  calls[1].resolve({ code: 200, data: {} });
  await host.flush();
  assert.deepEqual(
    calls.map((call) => call.name),
    ['getAdminBranding', 'uploadBrandingLogo', 'getAdminBranding']
  );
  calls[2].resolve({ code: 200, data: saved });
  await host.flush();
  assert.deepEqual(dispatched.at(-1), { type: 'branding/fetch' });
  assert.equal(notices.at(-1).description, 'admin.branding.toast.logoUpdated');
});
