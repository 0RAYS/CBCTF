import {
  IconActivity,
  IconArrowDownRight,
  IconArrowUpRight,
  IconCpu,
  IconNetwork,
  IconRoute,
} from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { buildDirectionShares, directionColor } from '@/components/features/Admin/traffic/trafficPresentation.js';
import { formatBytes } from '@/utils/format';

function formatShare(ratio) {
  const percent = ratio * 100;
  if (percent > 0 && percent < 0.1) return '<0.1%';
  return `${percent.toFixed(percent < 10 ? 1 : 0)}%`;
}

export default function TrafficSummary({ summary = {} }) {
  const { t } = useTranslation();
  const shares = buildDirectionShares(summary).filter((item) => item.bytes > 0);
  const totalShareBytes = shares.reduce((sum, item) => sum + item.bytes, 0);
  const tiles = [
    {
      icon: <IconActivity size={15} aria-hidden="true" />,
      label: t('admin.contests.trafficGraph.stats.totalTraffic'),
      value: formatBytes(summary.total_bytes, 1),
      sub: t('admin.contests.trafficGraph.stats.packets', { count: summary.total_packets || 0 }),
    },
    {
      icon: <IconArrowDownRight size={15} aria-hidden="true" />,
      label: t('admin.contests.trafficGraph.stats.ingress'),
      value: formatBytes(summary.ingress_bytes, 1),
    },
    {
      icon: <IconArrowUpRight size={15} aria-hidden="true" />,
      label: t('admin.contests.trafficGraph.stats.egress'),
      value: formatBytes(summary.egress_bytes, 1),
    },
    {
      icon: <IconNetwork size={15} aria-hidden="true" />,
      label: t('admin.contests.trafficGraph.stats.internal'),
      value: formatBytes(summary.internal_bytes, 1),
    },
    {
      icon: <IconRoute size={15} aria-hidden="true" />,
      label: t('admin.contests.trafficGraph.stats.connections'),
      value: summary.total_connections || 0,
    },
    {
      icon: <IconCpu size={15} aria-hidden="true" />,
      label: t('admin.contests.trafficGraph.stats.processes'),
      value: summary.process_count || 0,
    },
  ];
  return (
    <div className="grid gap-2">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        {tiles.map((item) => (
          <div key={item.label} className="min-w-0 rounded-lg border border-neutral-600 bg-black/20 px-3 py-2">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-neutral-800 text-neutral-300">
                {item.icon}
              </div>
              <div className="min-w-0">
                <div className="truncate text-[11px] font-mono text-neutral-400">{item.label}</div>
                <div className="truncate font-mono text-base text-neutral-50">{item.value}</div>
                {item.sub ? <div className="truncate font-mono text-[10px] text-neutral-500">{item.sub}</div> : null}
              </div>
            </div>
          </div>
        ))}
      </div>
      {shares.length > 0 ? (
        <div className="rounded-lg border border-neutral-600 bg-black/20 px-3 py-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-mono text-neutral-400">{t('admin.contests.trafficGraph.stats.directionMix')}</span>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {shares.map((item) => (
                <span key={item.direction} className="inline-flex items-center gap-1.5 text-neutral-300">
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-[2px]"
                    style={{ backgroundColor: directionColor(item.direction) }}
                  />
                  <span>{t(`admin.contests.trafficGraph.direction.${item.direction}`)}</span>
                  <span className="font-mono tabular-nums text-neutral-100">{formatBytes(item.bytes, 1)}</span>
                  <span className="font-mono tabular-nums text-neutral-500">{formatShare(item.ratio)}</span>
                </span>
              ))}
            </div>
          </div>
          <div className="mt-2 flex h-2 w-full gap-[2px] overflow-hidden rounded-full" aria-hidden="true">
            {shares.map((item) => (
              <div
                key={item.direction}
                title={`${t(`admin.contests.trafficGraph.direction.${item.direction}`)}: ${formatBytes(item.bytes, 1)} (${formatShare(item.ratio)})`}
                className="h-full min-w-[2px] rounded-[2px]"
                style={{
                  flexGrow: item.bytes,
                  flexBasis: 0,
                  backgroundColor: directionColor(item.direction),
                }}
              />
            ))}
          </div>
          <span className="sr-only">
            {t('admin.contests.trafficGraph.stats.totalTraffic')}: {formatBytes(totalShareBytes, 1)}
          </span>
        </div>
      ) : null}
    </div>
  );
}
