import { useTranslation } from 'react-i18next';
import { Card } from '@/components/common';
import TrafficBarList from '@/components/features/Admin/traffic/TrafficBarList.jsx';
import {
  directionColor,
  formatDurationMs,
  formatProcessLabel,
} from '@/components/features/Admin/traffic/trafficPresentation.js';

function DistributionCard({ title, children, className = '' }) {
  return (
    <div className={`min-w-0 rounded-lg border border-neutral-700/80 bg-black/20 p-3 ${className}`}>
      <div className="mb-2 text-xs font-mono text-neutral-300">{title}</div>
      {children}
    </div>
  );
}

export default function TrafficRankings({ topology, playback, fetchedAt }) {
  const { t, i18n } = useTranslation();
  const protocols = topology?.protocols || [];
  const applications = topology?.applications || [];
  const ports = topology?.ports || [];
  const regions = topology?.regions || [];
  const topTalkers = topology?.top_talkers || [];
  const topEdges = topology?.top_edges || [];
  const summary = topology?.summary || {};
  const windowInfo = playback?.windowInfo;
  const slice = playback?.slice;
  const empty = t('admin.contests.trafficGraph.rankings.empty');

  return (
    <Card padding="sm" className="rounded-md border-neutral-600 bg-neutral-900">
      <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
        <DistributionCard title={t('admin.contests.trafficGraph.rankings.protocols')}>
          <TrafficBarList
            emptyText={empty}
            items={protocols.map((item) => ({
              key: item.name,
              label: item.name,
              sub: t('admin.contests.trafficGraph.rankings.distributionMeta', {
                packets: item.packets || 0,
                connections: item.connections || 0,
              }),
              value: item.bytes,
            }))}
            maxItems={6}
          />
        </DistributionCard>
        <DistributionCard title={t('admin.contests.trafficGraph.rankings.applications')}>
          <TrafficBarList
            emptyText={empty}
            items={applications.map((item) => ({
              key: item.name,
              label: item.name,
              sub: t('admin.contests.trafficGraph.rankings.distributionMeta', {
                packets: item.packets || 0,
                connections: item.connections || 0,
              }),
              value: item.bytes,
            }))}
            maxItems={6}
          />
        </DistributionCard>
        <DistributionCard title={t('admin.contests.trafficGraph.rankings.ports')}>
          <TrafficBarList
            emptyText={empty}
            items={ports.map((item) => ({
              key: `${item.direction}|${item.protocol}|${item.port}|${item.service || ''}`,
              label: `${item.port}/${item.protocol}`,
              sub: [
                t(`admin.contests.trafficGraph.direction.${item.direction || 'internal'}`),
                item.service,
                t('admin.contests.trafficGraph.rankings.connections', { count: item.connections || 0 }),
              ]
                .filter(Boolean)
                .join(' · '),
              value: item.bytes,
              color: directionColor(item.direction),
            }))}
            maxItems={8}
          />
        </DistributionCard>
        <DistributionCard title={t('admin.contests.trafficGraph.rankings.talkers')}>
          <TrafficBarList
            emptyText={empty}
            items={topTalkers.map((item, index) => ({
              key: `${item.ip}-${index}`,
              label: item.label || item.ip,
              sub:
                item.dominant_process ||
                formatProcessLabel((item.processes || [])[0]) ||
                t('admin.contests.trafficGraph.rankings.connections', { count: item.connections || 0 }),
              value: item.bytes,
            }))}
            maxItems={6}
          />
        </DistributionCard>
        <DistributionCard title={t('admin.contests.trafficGraph.rankings.topEdges')}>
          <TrafficBarList
            emptyText={empty}
            items={topEdges.map((item, index) => ({
              key: `${item.ip || item.label}-${index}`,
              label: item.label,
              sub:
                item.dominant_process ||
                formatProcessLabel((item.processes || [])[0]) ||
                t(`admin.contests.trafficGraph.direction.${item.direction || 'internal'}`),
              value: item.bytes,
              color: directionColor(item.direction),
            }))}
            maxItems={6}
          />
        </DistributionCard>
        {regions.length > 0 ? (
          <DistributionCard title={t('admin.contests.trafficGraph.rankings.regions')}>
            <TrafficBarList
              emptyText={empty}
              items={regions.map((item, index) => ({
                key: `${item.country_code}-${item.asn || index}-${index}`,
                label: [item.country_code, item.country_name].filter(Boolean).join(' ') || item.as_org || '--',
                sub: [item.as_org, item.asn ? `AS${item.asn}` : ''].filter(Boolean).join(' · '),
                value: item.bytes,
              }))}
              maxItems={8}
            />
          </DistributionCard>
        ) : null}
      </div>
      {windowInfo ? (
        <div className="mt-3 border-t border-neutral-700 pt-3">
          <div className="flex flex-wrap gap-2 text-xs font-mono text-neutral-500">
            <span>
              {t('admin.contests.trafficGraph.footer.window', {
                start: formatDurationMs(windowInfo.start),
                end: formatDurationMs(windowInfo.end),
              })}
            </span>
            {slice ? (
              <span>{t('admin.contests.trafficGraph.footer.timeSlice', { count: formatDurationMs(slice) })}</span>
            ) : null}
            <span>
              {t('admin.contests.trafficGraph.footer.connectionCount', {
                count: summary.total_connections || 0,
              })}
            </span>
            <span>
              {t('admin.contests.trafficGraph.footer.visibleNodes', {
                nodes: summary.visible_nodes || 0,
                edges: summary.visible_edges || 0,
              })}
            </span>
            {fetchedAt ? (
              <span>
                {t('admin.contests.trafficGraph.footer.updatedAt', {
                  time: fetchedAt.toLocaleString(i18n.language || 'en-US'),
                })}
              </span>
            ) : null}
          </div>
        </div>
      ) : null}
    </Card>
  );
}
