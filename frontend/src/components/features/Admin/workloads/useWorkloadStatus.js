import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

// One request at a time; refresh never supersedes an in-flight request. Cleanup aborts and invalidates late responses.
export default function useWorkloadStatus(resourceId, load, enabled = true) {
  const { i18n } = useTranslation();
  const [state, setState] = useState({
    pods: [],
    refreshing: false,
    statusError: false,
    updatedAt: null,
  });
  const refresh = useRef(() => {});
  const fetchStatus = useEffectEvent((signal) => load(resourceId, signal));
  const formatClock = useEffectEvent(() => new Date().toLocaleTimeString(i18n.language || undefined));
  // The status belongs to the resource it was read for, so another resource replaces it before the render is committed.
  const statusScope = `${resourceId}:${enabled}`;
  const [seenScope, setSeenScope] = useState(statusScope);
  if (seenScope !== statusScope) {
    setSeenScope(statusScope);
    setState({
      pods: [],
      refreshing: false,
      statusError: false,
      updatedAt: null,
    });
  }
  useEffect(() => {
    let active = true;
    let timer;
    let inFlight = false;
    const controller = new AbortController();
    if (!enabled) return;
    const poll = async () => {
      if (!active || inFlight || !resourceId) return;
      clearTimeout(timer);
      inFlight = true;
      setState((previous) => ({ ...previous, refreshing: true }));
      try {
        const response = await fetchStatus(controller.signal);
        if (!active) return;
        if (response?.code !== 200) throw new Error(response?.msg);
        setState({
          pods: response.data?.pods ?? [],
          refreshing: false,
          statusError: false,
          updatedAt: formatClock(),
        });
      } catch {
        if (active)
          setState((previous) => ({
            ...previous,
            refreshing: false,
            statusError: true,
          }));
      } finally {
        inFlight = false;
        if (active) timer = setTimeout(poll, 5000);
      }
    };
    refresh.current = poll;
    poll();
    return () => {
      active = false;
      controller.abort();
      clearTimeout(timer);
      refresh.current = () => {};
    };
  }, [resourceId, enabled]);
  return { ...state, refreshStatus: () => refresh.current() };
}
