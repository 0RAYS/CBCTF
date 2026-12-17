import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from '@/utils/toast';
import { isStoppedStatus } from '@/components/features/Admin/workloads/runStatus';

// 靶机 Pod 状态轮询,详情弹窗与日志弹窗共用。
export default function useVictimPods({ victim, loadPods, translationKey }) {
  const { t, i18n } = useTranslation();
  const victimId = victim?.id;
  const stopped = isStoppedStatus(victim?.status);
  const [pods, setPods] = useState([]);
  const [podsLoading, setPodsLoading] = useState(!!victimId && !stopped);
  const [podsVictimId, setPodsVictimId] = useState(null);
  const [statusError, setStatusError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [updatedAt, setUpdatedAt] = useState(null);
  const refreshStatus = useRef(() => {});
  const fetchPods = useEffectEvent((signal) => loadPods(victim.id, signal));
  const reportError = useEffectEvent((key) => toast.danger({ description: t(`${translationKey}.logs.${key}`) }));
  const formatClock = useEffectEvent(() => new Date().toLocaleTimeString(i18n.language || undefined));

  // The pods belong to the victim they were read for, so another victim replaces them before the render is committed.
  const podsScope = `${victimId}:${stopped}`;
  const [seenScope, setSeenScope] = useState(podsScope);
  if (seenScope !== podsScope) {
    setSeenScope(podsScope);
    setPods([]);
    setPodsLoading(!!victimId && !stopped);
    setPodsVictimId(null);
    setStatusError(false);
    setUpdatedAt(null);
    setRefreshing(false);
  }

  useEffect(() => {
    let active = true;
    let timer;
    let inFlight = false;
    let first = true;
    const controller = new AbortController();
    refreshStatus.current = () => {};
    if (!victimId || stopped) return;
    const poll = async () => {
      if (!active || inFlight) return;
      clearTimeout(timer);
      inFlight = true;
      setRefreshing(true);
      try {
        const response = await fetchPods(controller.signal);
        if (!active) return;
        if (response?.code !== 200) throw new Error(response?.msg);
        const available = response.data?.pods ?? [];
        // 只接受带 container_statuses 的契约，缺少该字段按失败处理。
        if (!available.every((pod) => Array.isArray(pod.container_statuses))) throw new Error('invalid pod payload');
        setPods(available);
        setPodsVictimId(victimId);
        setStatusError(false);
        setUpdatedAt(formatClock());
      } catch {
        if (active) {
          setStatusError(true);
          if (first) reportError('fetchPodsFailed');
        }
      } finally {
        inFlight = false;
        if (active) {
          first = false;
          setPodsLoading(false);
          setRefreshing(false);
          timer = setTimeout(poll, 5000);
        }
      }
    };
    refreshStatus.current = poll;
    poll();
    return () => {
      active = false;
      controller.abort();
      clearTimeout(timer);
      refreshStatus.current = () => {};
    };
  }, [victimId, stopped]);

  return {
    pods,
    podsLoading,
    podsVictimId,
    statusError,
    refreshing,
    updatedAt,
    refreshStatus: () => refreshStatus.current(),
  };
}
