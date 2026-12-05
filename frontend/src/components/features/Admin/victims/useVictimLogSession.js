import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from '@/utils/toast';
import useVictimPods from '@/components/features/Admin/victims/useVictimPods';

export default function useVictimLogSession({ victim, loadPods, loadLogs, translationKey }) {
  const { t } = useTranslation();
  const status = useVictimPods({ victim, loadPods, translationKey });
  const { pods, podsLoading, podsVictimId, statusError, refreshing, updatedAt, refreshStatus } = status;
  const [podName, setPodName] = useState('');
  const [containerName, setContainerName] = useState('');
  const [logRevision, setLogRevision] = useState(0);
  const [lines, setLines] = useState(1000);
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(false);
  const previousSelection = useRef('');
  const request = useRef(0);
  const victimId = victim?.id;
  const fetchLogs = useEffectEvent(() => loadLogs(victim.id, podName, containerName, lines));
  const reportError = useEffectEvent((key) => toast.danger({ description: t(`${translationKey}.logs.${key}`) }));

  useEffect(() => {
    previousSelection.current = '';
  }, [victimId]);

  // 另一个靶机的选择与日志在渲染提交前就清掉。
  const [seenVictimId, setSeenVictimId] = useState(victimId);
  if (seenVictimId !== victimId) {
    setSeenVictimId(victimId);
    setPodName('');
    setContainerName('');
    setLines(1000);
    setContent('');
    setLoading(false);
  }

  // Pod 列表变化时对齐选择,选中的 Pod 或容器消失时清掉旧日志。
  const [seenPods, setSeenPods] = useState({ pods, podsVictimId, victimId, podName, containerName });
  if (
    seenPods.pods !== pods ||
    seenPods.podsVictimId !== podsVictimId ||
    seenPods.victimId !== victimId ||
    seenPods.podName !== podName ||
    seenPods.containerName !== containerName
  ) {
    setSeenPods({ pods, podsVictimId, victimId, podName, containerName });
    if (victimId && podsVictimId === victimId) {
      const selected = pods.find((pod) => pod.name === podName) ?? pods[0];
      const nextPod = selected?.name ?? '';
      const nextContainer = selected?.container_statuses.some((container) => container.name === containerName)
        ? containerName
        : (selected?.container_statuses[0]?.name ?? '');
      if (nextPod !== podName || nextContainer !== containerName) {
        setContent('');
        setLoading(false);
      }
      setPodName(nextPod);
      setContainerName(nextContainer);
    }
  }

  useEffect(() => {
    if (!victimId || podsVictimId !== victimId || !podName || !containerName) return;
    const session = ++request.current;
    const selection = JSON.stringify([podName, containerName]);
    const delay = previousSelection.current === selection ? 500 : 0;
    previousSelection.current = selection;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const response = await fetchLogs();
        if (response?.code !== 200) throw new Error(response?.msg);
        if (session === request.current) setContent(response.data?.logs ?? '');
      } catch {
        if (session === request.current) reportError('fetchLogsFailed');
      } finally {
        if (session === request.current) setLoading(false);
      }
    }, delay);
    return () => {
      clearTimeout(timer);
      request.current += 1;
    };
  }, [victimId, podsVictimId, podName, containerName, lines, logRevision]);

  return {
    pods,
    podsLoading,
    statusError,
    refreshing,
    updatedAt,
    refreshStatus,
    podName,
    containerName,
    lines,
    content,
    loading,
    setLines,
    refreshLogs: () => setLogRevision((value) => value + 1),
    selectPod: (name) => {
      setPodName(name);
      setContainerName(pods.find((pod) => pod.name === name)?.container_statuses[0]?.name ?? '');
      setContent('');
      setLoading(false);
    },
    selectContainer: (name) => {
      setContainerName(name);
      setContent('');
      setLoading(false);
    },
  };
}
