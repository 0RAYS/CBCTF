import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { transformWithOxc } from 'vite';
import { mountHook } from '#tests/helpers/pollingHookHarness.js';
import { findElement } from '#tests/helpers/systemLogsHarness.js';
import { readSources } from '#tests/helpers/architecture.js';

const componentURL = new URL('../src/components/common/Pagination.jsx', import.meta.url).href;
const helperURL = import.meta.resolve('#tests/helpers/paginationHarness.js');
const { code } = await transformWithOxc(await readFile(new URL(componentURL), 'utf8'), 'Pagination.jsx', {
  jsx: { runtime: 'automatic' },
});
const loader = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (context.parentURL === componentURL) {
      if (['react', 'react-i18next', 'motion/react', '@tabler/icons-react', '@/components/common/Button'].includes(specifier)) {
        return { url: helperURL, shortCircuit: true };
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    return url === componentURL ? { format: 'module', source: code, shortCircuit: true } : nextLoad(url, context);
  },
});
const { default: Pagination } = await import(componentURL);
loader.deregister();

const jumpInput = (host) => findElement(host.value, (item) => item.type === 'input' && item.props.type === 'number');

test('the jump input jumps to the typed page when Enter goes down', async (t) => {
  const pages = [];
  const host = mountHook(() => Pagination({ current: 1, total: 10, showJumpTo: true, onChange: (page) => pages.push(page) }));
  t.after(() => host.unmount());

  jumpInput(host).props.onChange({ target: { value: '7' } });
  await host.flush();
  jumpInput(host).props.onKeyDown({ key: 'Enter' });
  await host.flush();
  assert.deepEqual(pages, [7]);
  assert.equal(jumpInput(host).props.value, '');
});

test('another key leaves the page alone', async (t) => {
  const pages = [];
  const host = mountHook(() => Pagination({ current: 1, total: 10, showJumpTo: true, onChange: (page) => pages.push(page) }));
  t.after(() => host.unmount());

  jumpInput(host).props.onChange({ target: { value: '7' } });
  await host.flush();
  jumpInput(host).props.onKeyDown({ key: 'a' });
  await host.flush();
  assert.deepEqual(pages, []);
});

test('no source listens to the deprecated keypress event', () => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const offenders = [...readSources(root)]
    .filter(([, source]) => /keypress/i.test(source))
    .map(([file]) => file);
  assert.deepEqual(offenders, []);
});
