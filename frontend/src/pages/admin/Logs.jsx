import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { toast } from '@/utils/toast';
import { getSystemLogs } from '@/api/admin/system';
import { AnsiLog, Button } from '@/components/common';
import { IconRefresh } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import IpLookupDialog from '@/components/features/Admin/network/IpLookupDialog';
import useIpLookup from '@/components/features/Admin/network/useIpLookup';
import { injectClickableIps, isPublicIp } from '@/components/features/Admin/network/logIps';

const LOG_LEVELS = ['', 'DEBUG', 'INFO', 'WARNING', 'ERROR', 'FATAL', 'PANIC'];

const IP_ALLOWED_ATTR = ['data-ip', 'role', 'tabindex'];

function AdminLogs() {
  const [logs, setLogs] = useState([]);
  const [hasMore, setHasMore] = useState(true);
  const [failed, setFailed] = useState(false);
  const [level, setLevel] = useState('INFO');
  const [settled, setSettled] = useState(false);
  const pageSize = 100;
  const containerRef = useRef(null);
  const sentinelRef = useRef(null);
  const { t } = useTranslation();
  const pageRef = useRef(1);
  const loadingRef = useRef(false);
  const hasMoreRef = useRef(true);
  const scopeRef = useRef(null);
  const { lookup, close: closeIpLookup, dialogProps } = useIpLookup(level);
  const loading = !settled;

  const resetView = () => {
    setFailed(false);
    setHasMore(true);
    setLogs([]);
    setSettled(false);
  };

  // A new level starts the log view over before the render commits.
  const [seenLevel, setSeenLevel] = useState(level);
  if (seenLevel !== level) {
    setSeenLevel(level);
    resetView();
  }

  const fetchLogs = useCallback(
    (nextPage) => {
      const scope = scopeRef.current;
      if (!scope || scope.level !== level || scope.failed || loadingRef.current) return;
      loadingRef.current = true;
      return getSystemLogs({ limit: pageSize, offset: (nextPage - 1) * pageSize, level })
        .then((res) => {
          if (scopeRef.current !== scope) return;
          if (res.code === 200) {
            const list = Array.isArray(res.data) ? res.data : [];
            setLogs((prev) => (nextPage === 1 ? list : [...prev, ...list]));
            pageRef.current = nextPage;
            if (list.length < pageSize) {
              hasMoreRef.current = false;
              setHasMore(false);
            }
          } else {
            scope.failed = true;
            setFailed(true);
          }
        })
        .catch((error) => {
          if (scopeRef.current !== scope) return;
          toast.danger({ description: error.message || t('admin.logs.toast.fetchFailed') });
          scope.failed = true;
          setFailed(true);
        })
        .finally(() => {
          if (scopeRef.current === scope) {
            loadingRef.current = false;
            setSettled(true);
          }
        });
    },
    [level, t]
  );

  const resetScope = () => {
    // Only an explicit refresh or level change resumes loading after a failed page.
    scopeRef.current = { level };
    closeIpLookup();
    hasMoreRef.current = true;
    pageRef.current = 1;
    loadingRef.current = false;
    if (containerRef.current) containerRef.current.scrollTop = 0;
    fetchLogs(1);
  };

  const handleRefresh = () => {
    resetView();
    resetScope();
  };

  const handleLevelChange = (event) => {
    setLevel(event.target.value);
  };

  const refreshLogs = useEffectEvent(() => resetScope());

  useLayoutEffect(() => {
    refreshLogs();
    return () => {
      scopeRef.current = null;
    };
  }, [level]);

  useEffect(() => {
    const container = containerRef.current;
    const sentinel = sentinelRef.current;
    if (!container || !sentinel) return;

    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry.isIntersecting && hasMoreRef.current && !loadingRef.current) {
          const next = pageRef.current + 1;
          fetchLogs(next);
        }
      },
      { root: container, threshold: 1.0 }
    );

    // Re-observe after each page so a still-visible sentinel can load the next one.
    io.observe(sentinel);
    return () => io.disconnect();
  }, [fetchLogs, logs]);

  const handleLogActivation = (event) => {
    if (event.type === 'keydown' && (event.repeat || !['Enter', ' '].includes(event.key))) return;
    const target = event.target.closest?.('.ip-lookup-trigger[data-ip]');
    if (!target || !containerRef.current?.contains(target)) return;
    const ip = target.getAttribute('data-ip');
    if (!isPublicIp(ip)) return;
    event.preventDefault();
    event.stopPropagation();
    lookup(ip);
  };

  return (
    <div className="w-full mx-auto">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
        <label className="flex items-center gap-2 text-sm text-neutral-300">
          <span>{t('admin.logs.levelFilter')}</span>
          <select
            value={level}
            onChange={handleLevelChange}
            className="rounded-md border border-neutral-300/20 bg-black/30 px-3 py-2 text-sm text-neutral-100 outline-none focus:border-geek-400"
          >
            {LOG_LEVELS.map((item) => (
              <option key={item || 'all'} value={item}>
                {item === '' ? t('admin.logs.allLevels') : item}
              </option>
            ))}
          </select>
        </label>
        <Button variant="primary" size="sm" align="icon-left" icon={<IconRefresh size={16} />} onClick={handleRefresh}>
          {t('common.refresh')}
        </Button>
      </div>

      <div onKeyDown={handleLogActivation}>
        <AnsiLog
          ref={containerRef}
          content={logs}
          loading={loading && logs.length === 0}
          postProcess={injectClickableIps}
          allowedAttr={IP_ALLOWED_ATTR}
          onClick={handleLogActivation}
          className="max-h-[70vh]"
          sentinel={
            <div
              ref={sentinelRef}
              role={failed ? 'alert' : undefined}
              className="min-h-8 flex items-center justify-center text-neutral-500 text-xs"
            >
              {failed ? t('admin.logs.toast.fetchFailed') : hasMore ? t('admin.logs.loadMore') : t('admin.logs.noMore')}
            </div>
          }
        />
      </div>

      <IpLookupDialog {...dialogProps} />
    </div>
  );
}

export default AdminLogs;
