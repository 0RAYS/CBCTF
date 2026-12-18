import { useEffect, useEffectEvent, useMemo, useState } from 'react';
import { IconChartHistogram, IconTopologyStar3 } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { Card, Modal } from '@/components/common';
import TrafficCanvas from '@/components/features/Admin/traffic/TrafficCanvas.jsx';
import TrafficControls from '@/components/features/Admin/traffic/TrafficControls.jsx';
import TrafficHeader from '@/components/features/Admin/traffic/TrafficHeader.jsx';
import TrafficRankings from '@/components/features/Admin/traffic/TrafficRankings.jsx';
import TrafficSelectionPanel from '@/components/features/Admin/traffic/TrafficSelectionPanel.jsx';
import TrafficSummary from '@/components/features/Admin/traffic/TrafficSummary.jsx';
import TrafficTimeline from '@/components/features/Admin/traffic/TrafficTimeline.jsx';
import TrafficAnalysisPanel from '@/components/features/Admin/traffic/TrafficAnalysisPanel.jsx';
import TrafficSourceIssues from '@/components/features/Admin/traffic/TrafficSourceIssues.jsx';
import { buildAnalysisMarkers } from '@/components/features/Admin/traffic/trafficAnalysisModel.js';
import { filterTraffic, resolveTrafficSelection } from '@/components/features/Admin/traffic/trafficPresentation.js';
import useTrafficAnalysis from '@/components/features/Admin/traffic/useTrafficAnalysis.js';
import useTrafficPlayback from '@/components/features/Admin/traffic/useTrafficPlayback.js';
import useTrafficSession from '@/components/features/Admin/traffic/useTrafficSession.js';

export default function TrafficGraphDialog({ isOpen, onClose, container, contestId, teamId, fetchTraffic }) {
  const { t } = useTranslation();
  const session = useTrafficSession({
    isOpen,
    container,
    contestId,
    teamId,
    fetchTraffic,
  });
  const analysis = useTrafficAnalysis({
    isOpen,
    victimId: container?.id,
    contestId,
    teamId,
  });
  const { topology, fetchedAt, universeNodes, isFetching, scopeKey, selectionVersion } = session;
  const playback = useTrafficPlayback({
    isOpen,
    containerId: container?.id,
    scopeKey,
    topology,
    isFetching,
  });
  const { shift, slice } = playback;
  const [view, setView] = useState('topology');
  const [protocolFilter, setProtocolFilter] = useState(new Set());
  const [selectedEdgeId, setSelectedEdgeId] = useState('');
  const [selectedNodeId, setSelectedNodeId] = useState('');
  const [selectedFlow, setSelectedFlow] = useState(null);

  // A new scope drops the protocol filter and view; a new selection version drops the selection before the render is committed.
  const filterScope = `${isOpen}:${scopeKey}`;
  const [seenFilterScope, setSeenFilterScope] = useState(filterScope);
  if (seenFilterScope !== filterScope) {
    setSeenFilterScope(filterScope);
    if (isOpen) {
      setProtocolFilter(new Set());
      setView('topology');
    }
  }
  const [seenSelectionVersion, setSeenSelectionVersion] = useState(selectionVersion);
  if (seenSelectionVersion !== selectionVersion) {
    setSeenSelectionVersion(selectionVersion);
    setSelectedEdgeId('');
    setSelectedNodeId('');
    setSelectedFlow(null);
  }

  // Custom fetchers may be inline callbacks; read the latest without making their identity a request trigger.
  const fetchFrame = useEffectEvent(() => {
    void session.fetchData({ nextShift: shift, nextSlice: slice });
  });
  const invalidateFrame = useEffectEvent(() => session.invalidateFrame());
  useEffect(() => {
    if (!isOpen || !container?.id) return;
    fetchFrame();
    return () => invalidateFrame();
  }, [isOpen, scopeKey, shift, slice, container?.id]);

  const graph = useMemo(
    () => filterTraffic(topology, universeNodes, protocolFilter),
    [topology, universeNodes, protocolFilter]
  );
  const selection = resolveTrafficSelection(graph.nodes, graph.edges, selectedNodeId, selectedEdgeId);
  const report = analysis.data?.report;
  const markers = useMemo(
    () => buildAnalysisMarkers(report, topology?.started_at, topology?.total_duration || 0),
    [report, topology?.started_at, topology?.total_duration]
  );
  const findingCount = report ? (report.flags?.length || 0) + (report.indicators?.length || 0) : 0;
  const refreshFrame = () => void session.fetchData({ nextShift: shift, nextSlice: slice });
  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('admin.contests.trafficGraph.title')}
      size="full"
      className="!bg-neutral-900/95 !border-neutral-600"
      showHeader={false}
      bodyClassName="overflow-y-auto p-4 sm:p-5"
    >
      <div className="flex flex-col gap-3 pr-10 text-neutral-100 sm:pr-12">
        <TrafficHeader
          topology={topology}
          container={container}
          isFetching={isFetching}
          onRefresh={refreshFrame}
          onDownload={session.downloadTraffic}
        />
        <div className="flex flex-wrap items-center gap-2 border-b border-neutral-700/80 pb-1" role="tablist">
          {[
            {
              key: 'topology',
              icon: <IconTopologyStar3 size={15} aria-hidden="true" />,
              label: t('admin.contests.trafficGraph.views.topology'),
            },
            {
              key: 'analysis',
              icon: <IconChartHistogram size={15} aria-hidden="true" />,
              label: t('admin.contests.trafficGraph.views.analysis'),
              badge: findingCount > 0 ? findingCount : null,
            },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={view === item.key}
              onClick={() => setView(item.key)}
              className={`inline-flex items-center gap-2 rounded-t-md border-b-2 px-3 py-2 text-xs transition-colors ${
                view === item.key
                  ? 'border-geek-400 text-geek-300'
                  : 'border-transparent text-neutral-400 hover:text-neutral-200'
              }`}
            >
              {item.icon}
              {item.label}
              {item.badge ? (
                <span className="rounded-full border border-amber-400/40 bg-amber-400/10 px-1.5 py-0.5 font-mono text-[10px] text-amber-200">
                  {item.badge}
                </span>
              ) : null}
            </button>
          ))}
        </div>
        {session.fetchError ? (
          <p role="alert" className="text-sm text-red-300">
            {t('admin.contests.trafficGraph.toast.fetchFailed')}
          </p>
        ) : null}
        {view === 'topology' ? (
          topology ? (
            <>
              <TrafficSummary summary={topology.summary || {}} />
              <TrafficSourceIssues issues={topology.source_issues} />
              <TrafficTimeline
                timeline={topology.timeline || []}
                bucketMs={topology.timeline_bucket_ms || 1000}
                windowInfo={playback.windowInfo}
                totalDuration={playback.totalDuration}
                markers={markers}
                setShift={playback.setShift}
                maxShift={playback.maxShift}
                slice={slice}
                isFetching={isFetching}
                onInteract={() => playback.setIsPlaying(false)}
                controls={<TrafficControls playback={playback} isFetching={isFetching} />}
              />
              <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1.55fr)_360px]">
                <TrafficCanvas
                  scopeKey={scopeKey}
                  {...graph}
                  {...selection}
                  universeNodes={universeNodes}
                  protocolFilter={protocolFilter}
                  setProtocolFilter={setProtocolFilter}
                  selectedEdgeId={selectedEdgeId}
                  focusNodeId={selectedNodeId}
                  focusEdgeId={selectedEdgeId}
                  onSelectEdge={(id) => {
                    const next = selectedEdgeId === id ? '' : id;
                    setSelectedEdgeId(next);
                    setSelectedNodeId('');
                    setSelectedFlow(next ? graph.edges.find((edge) => edge.id === id) || null : null);
                  }}
                  onSelectNode={(id) => {
                    const next = selectedNodeId === id ? '' : id;
                    setSelectedNodeId(next);
                    setSelectedEdgeId('');
                    setSelectedFlow(null);
                  }}
                />
                <TrafficSelectionPanel {...selection} />
              </div>
              <TrafficRankings topology={topology} playback={playback} fetchedAt={fetchedAt} />
            </>
          ) : (
            <Card className="flex min-h-[320px] items-center justify-center border-neutral-600 bg-neutral-900 text-sm text-neutral-400">
              {isFetching ? t('common.loading') : t('admin.contests.trafficGraph.toast.fetchFailed')}
            </Card>
          )
        ) : (
          <TrafficAnalysisPanel
            key={scopeKey}
            analysis={analysis}
            topology={topology}
            victimId={container?.id}
            contestId={contestId}
            selectedNodeId={selectedNodeId}
            selectedEdge={selectedFlow}
            onSeek={(offset) => {
              playback.setIsPlaying(false);
              playback.setShift(Math.min(Math.max(offset, 0), playback.maxShift));
              setView('topology');
            }}
          />
        )}
      </div>
    </Modal>
  );
}
