import { useTranslation } from 'react-i18next';
import { Card, Chip } from '@/components/common';
import {
  edgeChipClass,
  ellipsis,
  formatProcessGeo,
  formatProcessLabel,
} from '@/components/features/Admin/traffic/trafficPresentation.js';
import { formatBytes } from '@/utils/format';

function ProcessList({ processes, limit = 4 }) {
  const { t } = useTranslation();
  if (!processes?.length) return null;
  return (
    <div className="mt-3 rounded-lg border border-neutral-700 bg-black/20 px-2.5 py-2">
      <div className="text-xs text-neutral-500">{t('admin.contests.trafficGraph.panel.processes')}</div>
      <div className="mt-2 grid gap-2">
        {processes.slice(0, limit).map((process, index) => {
          const geo = formatProcessGeo(process);
          return (
            <div key={`${formatProcessLabel(process)}-${index}`} className="grid gap-0.5 text-xs font-mono">
              <div className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate text-neutral-100">{formatProcessLabel(process) || '--'}</span>
                <span className="shrink-0 tabular-nums text-neutral-300">{formatBytes(process.bytes, 1)}</span>
              </div>
              {geo ? <div className="truncate text-[11px] text-neutral-500">{geo}</div> : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="min-w-0 rounded-lg border border-neutral-700 bg-black/20 px-2 py-1.5">
      <div className="truncate text-[11px] text-neutral-500">{label}</div>
      <div className="mt-0.5 truncate font-mono text-xs text-neutral-100">{value}</div>
    </div>
  );
}

export default function TrafficSelectionPanel({ selectedEdge, selectedNode }) {
  const { t } = useTranslation();
  return (
    <Card padding="sm" className="rounded-md border-neutral-600 bg-neutral-900">
      <div className="grid gap-2">
        <div className="rounded-lg border border-neutral-600 bg-black/20 p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-mono text-neutral-300">
                {t('admin.contests.trafficGraph.panel.selectedFlow')}
              </div>
              <div className="mt-1 truncate font-mono text-xs text-neutral-400">
                {selectedEdge
                  ? `${selectedEdge.source} -> ${selectedEdge.target}`
                  : t('admin.contests.trafficGraph.panel.selectedFlowHint')}
              </div>
            </div>
            {selectedEdge ? (
              <Chip
                label={t(`admin.contests.trafficGraph.direction.${selectedEdge.direction || 'internal'}`)}
                variant="tag"
                size="sm"
                colorClass={edgeChipClass(selectedEdge.direction)}
              />
            ) : null}
          </div>
          {selectedEdge ? (
            <>
              {selectedEdge.source_service || selectedEdge.target_service ? (
                <div className="mt-1.5 truncate text-[11px] text-neutral-500">
                  {[selectedEdge.source_service, selectedEdge.target_service].filter(Boolean).join(' -> ')}
                </div>
              ) : null}
              <div className="mt-3 grid grid-cols-4 gap-1.5">
                <Stat
                  label={t('admin.contests.trafficGraph.panel.edgeBytes')}
                  value={formatBytes(selectedEdge.bytes, 1)}
                />
                <Stat label={t('admin.contests.trafficGraph.panel.edgePackets')} value={selectedEdge.packets || 0} />
                <Stat
                  label={t('admin.contests.trafficGraph.panel.connections')}
                  value={selectedEdge.connections || 0}
                />
                <Stat
                  label={t('admin.contests.trafficGraph.panel.protocol')}
                  value={selectedEdge.dominant_proto || selectedEdge.dominant_app || '--'}
                />
              </div>
              {(selectedEdge.protocols || []).length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {(selectedEdge.protocols || []).slice(0, 5).map((protocol) => (
                    <Chip
                      key={protocol}
                      label={protocol}
                      variant="tag"
                      size="sm"
                      colorClass="border-neutral-600 bg-black/20 text-neutral-300"
                    />
                  ))}
                </div>
              ) : null}
              <ProcessList processes={selectedEdge.processes} />
            </>
          ) : null}
        </div>
        <div className="rounded-lg border border-neutral-600 bg-black/20 p-3">
          <div className="text-xs font-mono text-neutral-300">
            {t('admin.contests.trafficGraph.panel.selectedNode')}
          </div>
          {selectedNode ? (
            <>
              <div className="mt-1 truncate text-xs text-white">{selectedNode.label || selectedNode.ip}</div>
              <div className="mt-1 truncate text-[11px] text-neutral-500">
                {selectedNode.service ? `${selectedNode.service} / ${selectedNode.ip}` : selectedNode.ip}
                {selectedNode.zone
                  ? ` · ${t(`admin.contests.trafficGraph.nodeZone.${selectedNode.zone}`, { defaultValue: selectedNode.zone })}`
                  : ''}
              </div>
              {(selectedNode.services || []).length > 1 ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {(selectedNode.services || []).slice(0, 4).map((service) => (
                    <Chip
                      key={service}
                      label={ellipsis(service, 18)}
                      variant="tag"
                      size="sm"
                      colorClass="border-neutral-600 bg-black/20 text-neutral-300"
                    />
                  ))}
                </div>
              ) : null}
              <div className="mt-3 grid grid-cols-4 gap-1.5">
                <Stat
                  label={t('admin.contests.trafficGraph.panel.nodeTraffic')}
                  value={formatBytes(selectedNode.bytes, 1)}
                />
                <Stat label={t('admin.contests.trafficGraph.panel.edgePackets')} value={selectedNode.packets || 0} />
                <Stat
                  label={t('admin.contests.trafficGraph.panel.nodeConnections')}
                  value={selectedNode.connections || 0}
                />
                <Stat
                  label={t('admin.contests.trafficGraph.panel.protocol')}
                  value={(selectedNode.protocols || []).slice(0, 2).join(' / ') || '--'}
                />
              </div>
              <ProcessList processes={selectedNode.processes} />
            </>
          ) : null}
        </div>
      </div>
    </Card>
  );
}
