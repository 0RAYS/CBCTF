import { useEffect, useRef, useState } from 'react';
import { IconActivity, IconDownload, IconLink, IconRefresh } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { Button, Chip } from '@/components/common';
import { ellipsis, resolveVisibleInlineItems } from '@/components/features/Admin/traffic/trafficPresentation.js';

export default function TrafficHeader({ topology, container, isFetching, onRefresh, onDownload }) {
  const { t } = useTranslation();
  const accessIPRowRef = useRef(null);
  const [accessIPRowWidth, setAccessIPRowWidth] = useState(0);
  const accessIPs = topology?.ips || [];
  const { visibleItems: visibleAccessIPs, hiddenItems: hiddenAccessIPs } = resolveVisibleInlineItems(
    accessIPs,
    accessIPRowWidth
  );
  const exposed = topology?.center?.exposed || [];
  const visibleExposed = exposed.slice(0, 3);

  useEffect(() => {
    const element = accessIPRowRef.current;
    if (!element) return;
    const updateWidth = () => {
      const nextWidth = Math.round(element.getBoundingClientRect().width);
      setAccessIPRowWidth((current) => (current === nextWidth ? current : nextWidth));
    };
    updateWidth();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateWidth);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="rounded-md border border-neutral-600 bg-black/20 px-4 py-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-xs uppercase tracking-[0.24em] text-geek-400/80">
            <IconActivity size={13} aria-hidden="true" />
            <span>{t('admin.contests.trafficGraph.hero.kicker')}</span>
          </div>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <h3 className="text-lg font-['Maple_UI'] text-white">
              {topology?.center?.label || t('admin.contests.trafficGraph.hero.victim', { id: container?.id || '-' })}
            </h3>
            <span className="text-xs text-neutral-400">
              {t('admin.contests.trafficGraph.hero.subtitle', {
                challenge: container?.challenge || container?.challenge_name || `#${container?.id}`,
              })}
            </span>
          </div>
          {visibleExposed.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {visibleExposed.map((item) => (
                <Chip
                  key={item}
                  label={`${ellipsis(item, 32)}`}
                  title={item}
                  variant="tag"
                  size="sm"
                  colorClass="border-neutral-500/40 bg-black/20 text-neutral-300"
                />
              ))}
              {exposed.length > visibleExposed.length ? (
                <Chip
                  label={`+${exposed.length - visibleExposed.length}`}
                  title={exposed.slice(visibleExposed.length).join('\n')}
                  variant="tag"
                  size="sm"
                  className="cursor-help"
                  colorClass="border-neutral-500/30 bg-neutral-500/10 text-neutral-400"
                />
              ) : null}
            </div>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            size="sm"
            className="!h-8 !px-3"
            onClick={onRefresh}
            disabled={isFetching}
            icon={<IconRefresh size={14} className={isFetching ? 'animate-spin' : ''} />}
          >
            {t('common.refresh')}
          </Button>
          <Button size="sm" className="!h-8 !px-3" onClick={onDownload} icon={<IconDownload size={14} />}>
            {t('admin.contests.trafficGraph.actions.download')}
          </Button>
        </div>
      </div>
      <div ref={accessIPRowRef} className="mt-2 min-w-0">
        {accessIPs.length > 0 ? (
          <div className="flex flex-nowrap items-center gap-1.5 overflow-hidden">
            <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-neutral-500">
              <IconLink size={12} aria-hidden="true" />
              {t('admin.contests.trafficGraph.hero.clientIPs')}
            </span>
            {visibleAccessIPs.map((ip) => (
              <Chip
                key={ip}
                label={ip}
                title={ip}
                variant="tag"
                size="sm"
                className="shrink-0"
                colorClass="border-neutral-400/30 bg-neutral-400/10 text-neutral-300"
              />
            ))}
            {hiddenAccessIPs.length > 0 ? (
              <Chip
                label={`+${hiddenAccessIPs.length}`}
                title={hiddenAccessIPs.join('\n')}
                variant="tag"
                size="sm"
                className="shrink-0 cursor-help"
                colorClass="border-neutral-500/30 bg-neutral-500/10 text-neutral-400"
              />
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
