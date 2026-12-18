import { useMemo } from 'react';
import { IconAlertTriangle, IconFlag, IconNetwork, IconSitemap, IconUser, IconWorld } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import TrafficBarList from '@/components/features/Admin/traffic/TrafficBarList.jsx';
import { buildAnalysisCharts } from '@/components/features/Admin/traffic/trafficAnalysisModel.js';
import { directionColor } from '@/components/features/Admin/traffic/trafficPresentation.js';

const PREFIX = 'admin.contests.trafficGraph.analysis';

function ChartCard({ title, children }) {
  return (
    <div className="min-w-0 rounded-lg border border-neutral-700/80 bg-black/20 p-3">
      <div className="mb-2 text-xs font-mono text-neutral-300">{title}</div>
      {children}
    </div>
  );
}

export default function TrafficAnalysisCharts({ report, accesses = [] }) {
  const { t } = useTranslation();
  const charts = useMemo(() => buildAnalysisCharts(report, accesses), [report, accesses]);
  const label = (key, options) => t(`${PREFIX}.${key}`, options);
  const count = (value) => value;
  const tiles = [
    {
      icon: <IconFlag size={14} aria-hidden="true" />,
      label: label('charts.verifiedFlags'),
      value: charts.counts.verifiedFlags,
    },
    {
      icon: <IconFlag size={14} aria-hidden="true" />,
      label: label('charts.candidateFlags'),
      value: charts.counts.candidateFlags,
    },
    {
      icon: <IconAlertTriangle size={14} aria-hidden="true" />,
      label: label('charts.indicators'),
      value: charts.counts.indicators,
    },
    {
      icon: <IconWorld size={14} aria-hidden="true" />,
      label: label('charts.http'),
      value: charts.counts.http,
    },
    {
      icon: <IconNetwork size={14} aria-hidden="true" />,
      label: label('charts.dns'),
      value: charts.counts.dns,
    },
    {
      icon: <IconSitemap size={14} aria-hidden="true" />,
      label: label('charts.sessions'),
      value: charts.counts.sessions,
    },
    {
      icon: <IconUser size={14} aria-hidden="true" />,
      label: label('charts.accesses'),
      value: charts.counts.accesses,
    },
  ];
  const empty = label('charts.empty');
  const mapCounts = (items) =>
    items.map((item) => ({
      key: item.name,
      label: item.name,
      value: item.count,
      valueText: String(item.count),
    }));
  const mapRules = (items) =>
    items.map((item) => ({
      key: item.name,
      label: label(`rules.${item.name}`, { defaultValue: item.name }),
      value: item.count,
      valueText: String(item.count),
    }));
  const hasCharts = [
    charts.httpMethods,
    charts.httpStatuses,
    charts.httpHosts,
    charts.dnsTypes,
    charts.dnsDomains,
    charts.indicatorRules,
    charts.sessionDirections,
    charts.clientIPs,
    charts.flagEncodings,
  ].some((items) => items.length > 0);

  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
        {tiles.map((tile) => (
          <div
            key={tile.label}
            className="flex min-w-0 items-center gap-2 rounded-lg border border-neutral-600 bg-black/20 px-2.5 py-2"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-neutral-800 text-neutral-300">
              {tile.icon}
            </span>
            <div className="min-w-0">
              <div className="truncate text-[11px] font-mono text-neutral-400">{tile.label}</div>
              <div className="font-mono text-base text-neutral-50">{tile.value}</div>
            </div>
          </div>
        ))}
      </div>
      {hasCharts ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {charts.indicatorRules.length > 0 ? (
            <ChartCard title={label('charts.attackRules')}>
              <TrafficBarList items={mapRules(charts.indicatorRules)} valueFormatter={count} emptyText={empty} />
            </ChartCard>
          ) : null}
          {charts.httpMethods.length > 0 ? (
            <ChartCard title={label('charts.httpMethods')}>
              <TrafficBarList items={mapCounts(charts.httpMethods)} valueFormatter={count} emptyText={empty} />
            </ChartCard>
          ) : null}
          {charts.httpStatuses.length > 0 ? (
            <ChartCard title={label('charts.httpStatuses')}>
              <TrafficBarList items={mapCounts(charts.httpStatuses)} valueFormatter={count} emptyText={empty} />
            </ChartCard>
          ) : null}
          {charts.httpHosts.length > 0 ? (
            <ChartCard title={label('charts.httpHosts')}>
              <TrafficBarList items={mapCounts(charts.httpHosts)} valueFormatter={count} emptyText={empty} />
            </ChartCard>
          ) : null}
          {charts.dnsTypes.length > 0 ? (
            <ChartCard title={label('charts.dnsTypes')}>
              <TrafficBarList items={mapCounts(charts.dnsTypes)} valueFormatter={count} emptyText={empty} />
            </ChartCard>
          ) : null}
          {charts.dnsDomains.length > 0 ? (
            <ChartCard title={label('charts.dnsDomains')}>
              <TrafficBarList items={mapCounts(charts.dnsDomains)} valueFormatter={count} emptyText={empty} />
            </ChartCard>
          ) : null}
          {charts.sessionDirections.length > 0 ? (
            <ChartCard title={label('charts.sessionDirections')}>
              <TrafficBarList
                emptyText={empty}
                items={charts.sessionDirections.map((item) => ({
                  key: item.name,
                  label: label(`directions.${item.name}`, { defaultValue: item.name }),
                  sub: label('charts.sessionsMeta', { count: item.count, packets: item.packets }),
                  value: item.bytes,
                  color: directionColor(item.name),
                }))}
              />
            </ChartCard>
          ) : null}
          {charts.clientIPs.length > 0 ? (
            <ChartCard title={label('charts.clientIPs')}>
              <TrafficBarList items={mapCounts(charts.clientIPs)} valueFormatter={count} emptyText={empty} />
            </ChartCard>
          ) : null}
          {charts.flagEncodings.length > 0 ? (
            <ChartCard title={label('charts.flagEncodings')}>
              <TrafficBarList items={mapCounts(charts.flagEncodings)} valueFormatter={count} emptyText={empty} />
            </ChartCard>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
