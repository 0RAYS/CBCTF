import assert from 'node:assert/strict';
import {registerToastHandler, toast} from '@/utils/toast.js';

// Only the React lifecycle boundary is replaced; tests import the production hooks.
let rendering;

export const notices = [];
export { toast };
registerToastHandler((notice) => {
  assert.equal(typeof notice.description, 'string', 'notifications must supply their description as an options object');
  notices.push(notice);
});
export const useTranslation = () => ({ t: (key) => key, i18n: { language: 'en-US' } });

export function useState(initial) {
  const host = rendering;
  const index = host.cursor++;
  if (!host.slots[index]) {
    const slot = { value: typeof initial === 'function' ? initial() : initial };
    slot.set = (next) => {
      if (!host.mounted) {
        host.lateUpdates += 1;
        return;
      }
      const value = typeof next === 'function' ? next(slot.value) : next;
      if (!Object.is(value, slot.value)) {
        slot.value = value;
        host.dirty = true;
      }
    };
    host.slots[index] = slot;
  }
  const slot = host.slots[index];
  return [slot.value, slot.set];
}

export function useRef(value) {
  const host = rendering;
  const index = host.cursor++;
  host.slots[index] ??= { current: value };
  return host.slots[index];
}

export function useCallback(callback, deps) {
  const host = rendering;
  const index = host.cursor++;
  const previous = host.slots[index];
  if (!previous || deps.some((dep, i) => !Object.is(dep, previous.deps[i]))) {
    host.slots[index] = { deps, callback };
  }
  return host.slots[index].callback;
}

export function useEffectEvent(callback) {
  const host = rendering;
  const index = host.cursor++;
  const slot = (host.slots[index] ??= {});
  slot.callback = callback;
  slot.event ??= (...args) => slot.callback(...args);
  return slot.event;
}

export function useEffect(setup, deps) {
  const host = rendering;
  const index = host.cursor++;
  const previous = host.slots[index];
  if (!previous || deps.some((dep, i) => !Object.is(dep, previous.deps[i]))) {
    host.effects.push({ index, setup, deps });
  }
}

export const useLayoutEffect = useEffect;

export function mountHook(render) {
  const host = {
    slots: [],
    effects: [],
    mounted: true,
    dirty: true,
    lateUpdates: 0,
    render() {
      host.dirty = false;
      host.cursor = 0;
      rendering = host;
      try {
        host.value = render();
      } finally {
        rendering = null;
      }
      const effects = host.effects.splice(0);
      for (const { index } of effects) host.slots[index]?.cleanup?.();
      for (const { index, setup, deps } of effects) host.slots[index] = { deps, setup, cleanup: setup() };
    },
    // remount runs every cleanup and then every setup again, keeping the state and refs,
    // the way StrictMode remounts an effect.
    remount() {
      const slots = host.slots.slice();
      for (const slot of slots) slot?.cleanup?.();
      for (const slot of slots) if (slot?.setup) slot.cleanup = slot.setup();
    },
    async flush() {
      // Drain async requests and batched state updates without advancing the fake clock.
      for (let turn = 0; turn < 20; turn += 1) {
        await Promise.resolve();
        if (host.mounted && host.dirty) host.render();
      }
      assert.equal(host.dirty && host.mounted, false, 'hook updates must settle');
    },
    unmount() {
      if (!host.mounted) return;
      host.mounted = false;
      for (const slot of host.slots) slot?.cleanup?.();
    },
  };
  host.render();
  return host;
}

// mountWithClock 用受控时钟挂载 hook，并记录创建与清除的定时器。
// setup 收到冻结的当前时刻，返回渲染函数。
export function mountWithClock(t, setup) {
  const realSetInterval = globalThis.setInterval;
  const realClearInterval = globalThis.clearInterval;
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: Date.now() });
  const created = [];
  const cleared = [];
  const mockSetInterval = globalThis.setInterval;
  const mockClearInterval = globalThis.clearInterval;
  globalThis.setInterval = (...args) => {
    const timer = mockSetInterval(...args);
    created.push(timer);
    return timer;
  };
  globalThis.clearInterval = (timer) => {
    cleared.push(timer);
    return mockClearInterval(timer);
  };
  t.after(() => {
    globalThis.setInterval = realSetInterval;
    globalThis.clearInterval = realClearInterval;
  });
  const host = mountHook(setup(Date.now()));
  t.after(() => host.unmount());
  return { host, created, cleared };
}
