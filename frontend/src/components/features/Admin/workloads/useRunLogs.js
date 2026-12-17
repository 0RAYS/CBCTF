import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { normalizeRunLogs } from '@/components/features/Admin/workloads/runLogModel';
import { startVisiblePolling } from '@/utils/visiblePolling.js';

const POLL_INTERVAL = 2000;
// A task reports its progress once it starts, so the view waits a moment
// before it stops watching a log that stayed empty.
const POLL_GRACE = 60 * 1000;

// useRunLogs loads the run logs of one target and follows the runs that are
// still going. The reload key names the target, a change of it loads the logs
// of the new target.
export default function useRunLogs({ fetchLogs, reloadKey = '', enabled = true }) {
  const [logs, setLogs] = useState([]);
  const [polling, setPolling] = useState(false);
  const [reloadCount, setReloadCount] = useState(0);
  const pollState = useRef({ running: false, since: 0 });
  const generation = useRef(0);

  const load = useEffectEvent(() => {
    if (!fetchLogs) return Promise.resolve(null);
    const request = ++generation.current;
    return fetchLogs()
      .then((response) => {
        if (response?.code !== 200) return null;
        const payload = normalizeRunLogs(response.data);
        if (request !== generation.current) return null;
        setLogs(payload);
        return payload;
      })
      .catch(() => null);
  });

  const active = enabled && reloadKey !== '' && reloadKey != null;

  // A new target or an explicit reload starts watching the logs again before the render is committed.
  const loadKey = `${reloadKey}:${reloadCount}:${active}`;
  const [seenLoad, setSeenLoad] = useState(null);
  if (active && seenLoad !== loadKey) {
    setSeenLoad(loadKey);
    setPolling(true);
  } else if (!active && seenLoad !== null) {
    setSeenLoad(null);
    setPolling(false);
  }

  useEffect(() => {
    if (!active) {
      generation.current += 1;
      return;
    }
    pollState.current = { running: false, since: Date.now() };
    load();
  }, [reloadKey, reloadCount, active]);

  useEffect(() => {
    if (!polling || !active) return undefined;
    const stop = startVisiblePolling(async () => {
      const payload = await load();
      if (!payload) return;
      if (payload.some((log) => log.running)) {
        pollState.current.running = true;
        return;
      }
      if (pollState.current.running || Date.now() - pollState.current.since > POLL_GRACE) {
        setPolling(false);
      }
    }, POLL_INTERVAL);
    return stop;
  }, [polling, active]);

  const refresh = useCallback(() => {
    pollState.current = { running: false, since: Date.now() };
    setPolling(true);
    setReloadCount((count) => count + 1);
  }, []);

  return { logs, refresh };
}
