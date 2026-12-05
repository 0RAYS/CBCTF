import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from '@/utils/toast';
import { startVisiblePolling } from '@/utils/visiblePolling.js';
import {
  buildVictimListParams,
  selectPageVictims,
  toggleVictimSelection,
} from '@/components/features/Admin/victims/victimPayload';

export default function useVictimList(scope) {
  const { t } = useTranslation();
  const [containers, setContainers] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [runningCount, setRunningCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [filters, setFilters] = useState(
    scope.contestId ? { user_id: '', team_id: '', challenge_id: '' } : { user_id: '', challenge_id: '' }
  );
  const [selectedContainers, setSelectedContainers] = useState([]);
  const [showDeleted, setShowDeleted] = useState(false);
  const [refreshInterval, setRefreshInterval] = useState(10);
  const [loadedQuery, setLoadedQuery] = useState(null);
  const request = useRef(0);
  const inFlight = useRef(null);
  const pageSize = 20;
  // 后台轮询不会清空列表
  const queryKey = `${scope.contestId}|${currentPage}|${showDeleted}|${JSON.stringify(filters)}`;
  const loading = loadedQuery !== queryKey;

  const refresh = () => {
    const session = ++request.current;
    inFlight.current = session;
    return scope
      .loadVictims(buildVictimListParams(filters, currentPage, showDeleted, pageSize))
      .then((response) => {
        if (session !== request.current || response.code !== 200) return;
        setContainers(response.data.victims || []);
        setTotalCount(response.data.count || 0);
        setRunningCount(response.data.running || 0);
      })
      .catch((error) => {
        if (session === request.current) {
          toast.danger({ description: error.message || t(`${scope.translationKey}.toast.fetchContainersFailed`) });
        }
      })
      .finally(() => {
        if (inFlight.current === session) inFlight.current = null;
        if (session === request.current) setLoadedQuery(queryKey);
      });
  };
  const refreshLatest = useEffectEvent(refresh);

  useEffect(() => {
    refreshLatest();
    return () => {
      request.current += 1;
      inFlight.current = null;
    };
  }, [currentPage, filters, showDeleted, scope.contestId, scope.translationKey]);

  useEffect(() => {
    if (refreshInterval <= 0) return;
    return startVisiblePolling(() => {
      // Only polling skips busy queries; manual refresh supersedes them.
      if (inFlight.current === null) refreshLatest();
    }, refreshInterval * 1000);
  }, [refreshInterval]);

  return {
    containers,
    totalCount,
    runningCount,
    currentPage,
    pageSize,
    filters,
    selectedContainers,
    showDeleted,
    loading,
    refreshInterval,
    setRefreshInterval,
    refresh,
    setSelectedContainers,
    stats: {
      totalContainers: totalCount,
      runningContainers: runningCount,
      stoppedContainers: totalCount - runningCount,
    },
    onFilterChange: (key, value) => {
      setFilters((previous) => ({ ...previous, [key]: value }));
      setCurrentPage(1);
    },
    onResetFilters: () => {
      setFilters((previous) => Object.fromEntries(Object.keys(previous).map((key) => [key, ''])));
      setCurrentPage(1);
    },
    onPageChange: setCurrentPage,
    onToggleShowDeleted: () => {
      setShowDeleted((previous) => !previous);
      setCurrentPage(1);
      setSelectedContainers([]);
    },
    onContainerSelect: (id) => setSelectedContainers((previous) => toggleVictimSelection(previous, containers, id)),
    onSelectAll: () => setSelectedContainers((previous) => selectPageVictims(previous, containers)),
  };
}
