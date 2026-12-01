import { useEffect, useEffectEvent, useReducer, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from '@/utils/toast';
import { useDebounce } from '@/hooks/useDebounce';
import { startVisiblePolling } from '@/utils/visiblePolling.js';
import {
  createTaskQuery,
  livePollingDelay,
  normalizeTaskPayload,
  taskQueryParams,
  taskQueryReducer,
} from '@/components/features/Admin/tasks/taskModel';

// The history and the live tab share the query, the request path and the payload shape.
export default function useTaskList(active, { fetchTasks, errorKey, poll = false }) {
  const { t } = useTranslation();
  const [query, dispatch] = useReducer(taskQueryReducer, undefined, createTaskQuery);
  const [data, setData] = useState(() => normalizeTaskPayload());
  const [loadedQuery, setLoadedQuery] = useState(null);
  const [refreshInterval, setRefreshInterval] = useState(10);
  const [revision, refresh] = useReducer((value) => value + 1, 0);
  const pending = useRef(false);
  // 输入过程中不打断已有结果
  const requestQuery = useDebounce(query, 300);
  // 轮询刷新不会清空表格
  const loading = active && loadedQuery !== requestQuery;
  const reportError = useEffectEvent((error) => {
    toast.danger({ description: error.message || t(errorKey) });
  });

  useEffect(() => {
    if (!active) return;
    let current = true;
    // Query changes and refreshes have one request path, including the first mount.
    Promise.resolve().then(async () => {
      if (!current) return;
      pending.current = true;
      try {
        const response = await fetchTasks(taskQueryParams(requestQuery));
        if (current && response.code === 200) setData(normalizeTaskPayload(response.data));
      } catch (error) {
        if (current) reportError(error);
      } finally {
        if (current) {
          pending.current = false;
          setLoadedQuery(requestQuery);
        }
      }
    });
    return () => {
      current = false;
      pending.current = false;
    };
  }, [active, fetchTasks, requestQuery, revision]);

  useEffect(() => {
    if (!poll) return undefined;
    const delay = livePollingDelay(active, refreshInterval);
    if (delay === null) return undefined;
    return startVisiblePolling(() => {
      if (!pending.current) refresh();
    }, delay);
  }, [poll, active, refreshInterval]);

  return { ...data, query, dispatch, refresh, refreshInterval, setRefreshInterval, loading };
}
