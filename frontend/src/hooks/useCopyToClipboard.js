import { useCallback, useEffect, useRef, useState } from 'react';

/** 剪贴板复制，按 key 记录已复制状态并在超时后复位。 */
export function useCopyToClipboard(timeout = 2000) {
  const [copied, setCopied] = useState({});
  const timers = useRef(new Map());
  const alive = useRef(true);

  useEffect(() => {
    const pending = timers.current;
    alive.current = true;
    return () => {
      alive.current = false;
      pending.forEach(clearTimeout);
      pending.clear();
    };
  }, []);

  const copy = useCallback(
    async (value, key = value) => {
      try {
        await navigator.clipboard.writeText(value);
      } catch {
        // 剪贴板权限被拒绝时不显示虚假的成功状态。
        return false;
      }
      if (!alive.current) return false;
      clearTimeout(timers.current.get(key));
      setCopied((previous) => ({ ...previous, [key]: true }));
      timers.current.set(
        key,
        setTimeout(() => {
          timers.current.delete(key);
          setCopied((previous) => ({ ...previous, [key]: false }));
        }, timeout)
      );
      return true;
    },
    [timeout]
  );

  return { copied, copy };
}
