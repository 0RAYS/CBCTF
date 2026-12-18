import { useMemo } from 'react';
import { IconZoomIn, IconZoomOut } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { Button, Card } from '@/components/common';
import {
  buildLines,
  buildPositions,
  CENTER_Y,
  resolveEdgeLabels,
  VIEWBOX_WIDTH,
  ZOOM_STEP,
} from '@/components/features/Admin/traffic/trafficLayout.js';
import {
  buildCompactNodeLabel,
  buildCompactNodeMeta,
  buildTrafficFocus,
  directionColor,
  edgeTone,
  ellipsis,
  TRAFFIC_DIRECTION_ORDER,
} from '@/components/features/Admin/traffic/trafficPresentation.js';
import useTopologyViewport from '@/components/features/Admin/traffic/useTopologyViewport.js';
import { formatBytes } from '@/utils/format';

const TOPOLOGY_CANVAS_HEIGHT = 'clamp(420px, calc(100vh - 280px), 720px)';
const NODE_ZONE_COLORS = {
  victim: '#597ef7',
  private: '#00a888',
  external: '#d28e05',
  loopback: '#8a8a8a',
};

function NodeGlyph({ zone }) {
  if (zone === 'victim') {
    return (
      <g stroke="currentColor" strokeWidth="1.1" fill="none" strokeLinecap="round">
        <rect x="-4" y="-5" width="8" height="4" rx="1" />
        <rect x="-4" y="1" width="8" height="4" rx="1" />
        <path d="M -1.5 3 H -0.5 M 1 3 H 2" />
      </g>
    );
  }
  if (zone === 'private') {
    return (
      <g stroke="currentColor" strokeWidth="1.1" fill="none" strokeLinecap="round">
        <rect x="-5" y="-4.5" width="4.5" height="4" rx="1" />
        <rect x="0.5" y="0.5" width="4.5" height="4" rx="1" />
        <path d="M -2.8 -0.5 V 2.5 H 0.5" />
      </g>
    );
  }
  if (zone === 'loopback') {
    return (
      <g stroke="currentColor" strokeWidth="1.1" fill="none" strokeLinecap="round">
        <path d="M -4.5 0 A 4.5 4.5 0 1 1 0 4.5" />
        <path d="M -4.5 0 L -2.5 -1.5 M -4.5 0 L -2.6 1.5" />
      </g>
    );
  }
  return (
    <g stroke="currentColor" strokeWidth="1.1" fill="none" strokeLinecap="round">
      <circle cx="0" cy="0" r="4.8" />
      <path d="M -4.8 0 H 4.8 M 0 -4.8 C 2.4 -2.4 2.4 2.4 0 4.8 C -2.4 2.4 -2.4 -2.4 0 -4.8" />
    </g>
  );
}

export default function TrafficCanvas({
  scopeKey,
  nodes,
  edges,
  universeNodes,
  universeProtocols,
  activeProtocolSet,
  protocolFilter,
  setProtocolFilter,
  selectedEdgeId,
  selectedEdge,
  selectedNode,
  focusNodeId,
  focusEdgeId,
  onSelectEdge,
  onSelectNode,
}) {
  const { t } = useTranslation();
  const { canvasRef, zoom, viewBox, applyZoom, resetView, startDrag, onDrag, stopDrag, canSelect } =
    useTopologyViewport(scopeKey);
  const allLayoutNodes = universeNodes ?? nodes;
  const positions = useMemo(() => buildPositions(allLayoutNodes), [allLayoutNodes]);
  const activeNodeIds = useMemo(() => new Set(nodes.map((node) => node.id)), [nodes]);
  const lines = useMemo(() => buildLines(edges, positions), [edges, positions]);
  const labelPlacements = useMemo(
    () => resolveEdgeLabels(lines, positions, selectedEdgeId),
    [lines, positions, selectedEdgeId]
  );
  const focus = useMemo(() => buildTrafficFocus(edges, focusNodeId, focusEdgeId), [edges, focusNodeId, focusEdgeId]);
  const orderedLines = useMemo(
    () =>
      [...lines].sort((a, b) => {
        const aSelected = a.id === selectedEdgeId ? 1 : 0;
        const bSelected = b.id === selectedEdgeId ? 1 : 0;
        if (aSelected !== bSelected) return aSelected - bSelected;
        if ((a.bytes || 0) !== (b.bytes || 0)) return (a.bytes || 0) - (b.bytes || 0);
        return String(a.id || '').localeCompare(String(b.id || ''));
      }),
    [lines, selectedEdgeId]
  );

  const toggleProtocol = (proto) => {
    setProtocolFilter((current) => {
      const next = new Set(current);
      if (next.has(proto)) next.delete(proto);
      else next.add(proto);
      return next;
    });
  };
  const handleSelectEdge = (id) => {
    if (canSelect()) onSelectEdge(id);
  };
  const handleSelectNode = (id) => {
    if (canSelect()) onSelectNode(id);
  };

  return (
    <Card padding="none" className="overflow-hidden rounded-md border-neutral-600 bg-neutral-900">
      <div className="flex flex-col">
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-neutral-600 px-4 py-3">
          <div>
            <div className="text-sm font-mono text-neutral-300">{t('admin.contests.trafficGraph.canvas.title')}</div>
            <div className="mt-1 text-xs text-neutral-500">{t('admin.contests.trafficGraph.canvas.subtitle')}</div>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {TRAFFIC_DIRECTION_ORDER.map((direction) => (
              <span key={direction} className="inline-flex items-center gap-1.5 text-xs text-neutral-300">
                <span
                  aria-hidden="true"
                  className="inline-block h-[2px] w-4 rounded-full"
                  style={{ backgroundColor: directionColor(direction) }}
                />
                {t(`admin.contests.trafficGraph.direction.${direction}`)}
              </span>
            ))}
            <span className="rounded border border-neutral-500/30 bg-black/20 px-2 py-0.5 font-mono text-xs text-neutral-300">
              x{zoom.toFixed(2)}
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="!h-8 !w-8 !text-neutral-300 hover:!text-neutral-100"
              onClick={() => applyZoom(zoom - ZOOM_STEP)}
              title={t('admin.contests.trafficGraph.canvas.zoomOut')}
            >
              <IconZoomOut size={16} />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="!h-8 !w-8 !text-neutral-300 hover:!text-neutral-100"
              onClick={() => applyZoom(zoom + ZOOM_STEP)}
              title={t('admin.contests.trafficGraph.canvas.zoomIn')}
            >
              <IconZoomIn size={16} />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="!h-8 !px-3 !text-neutral-300 hover:!text-neutral-100"
              onClick={resetView}
            >
              {t('common.reset')}
            </Button>
          </div>
        </div>
        {universeProtocols.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 border-b border-neutral-700/80 px-4 py-2">
            <span className="shrink-0 text-xs text-neutral-400">{t('admin.contests.trafficGraph.filter.label')}</span>
            {universeProtocols.map((proto) => {
              const active = protocolFilter.has(proto);
              const inCurrentFrame = activeProtocolSet.has(proto);
              return (
                <button
                  key={proto}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleProtocol(proto)}
                  className={[
                    'inline-flex items-center rounded border px-2 py-0.5 font-mono text-xs transition-colors',
                    active
                      ? 'border-geek-400/60 bg-geek-400/20 text-geek-300'
                      : inCurrentFrame
                        ? 'border-neutral-600 bg-black/20 text-neutral-400 hover:border-neutral-500 hover:text-neutral-300'
                        : 'border-neutral-600/60 bg-black/15 text-neutral-500 hover:border-neutral-500 hover:text-neutral-400',
                  ].join(' ')}
                >
                  {proto}
                </button>
              );
            })}
            {protocolFilter.size > 0 ? (
              <button
                type="button"
                onClick={() => setProtocolFilter(new Set())}
                className="ml-1 text-xs text-neutral-500 transition-colors hover:text-neutral-300"
              >
                {t('admin.contests.trafficGraph.filter.clear')}
              </button>
            ) : null}
          </div>
        ) : null}
        <div
          ref={canvasRef}
          style={{ height: TOPOLOGY_CANVAS_HEIGHT }}
          className="relative cursor-grab overflow-hidden bg-[linear-gradient(180deg,rgba(0,0,0,.14),rgba(0,0,0,.05))] active:cursor-grabbing"
          onPointerMove={onDrag}
          onPointerUp={stopDrag}
          onPointerLeave={stopDrag}
        >
          <div className="pointer-events-none absolute inset-0 opacity-20 [background-image:linear-gradient(rgba(82,82,82,.45)_1px,transparent_1px),linear-gradient(90deg,rgba(82,82,82,.45)_1px,transparent_1px)] [background-size:34px_34px]" />
          <div className="absolute left-3 top-3 z-10 text-xs text-neutral-400">
            {t('admin.contests.trafficGraph.canvas.zoomHint')}
          </div>
          {edges.length === 0 ? (
            <div className="pointer-events-none absolute inset-x-0 bottom-6 z-10 flex justify-center">
              <span className="rounded-md border border-neutral-700 bg-neutral-900/90 px-3 py-1.5 text-xs text-neutral-400">
                {t('admin.contests.trafficGraph.canvas.empty')}
              </span>
            </div>
          ) : null}
          <svg
            viewBox={viewBox}
            className="absolute inset-0 h-full w-full select-none touch-none"
            shapeRendering="geometricPrecision"
            textRendering="geometricPrecision"
            onPointerDown={startDrag}
          >
            <defs>
              {TRAFFIC_DIRECTION_ORDER.map((direction) => (
                <marker
                  key={direction}
                  id={`traffic-arrow-${direction}`}
                  viewBox="0 0 10 10"
                  refX="8.5"
                  refY="5"
                  markerWidth="9"
                  markerHeight="9"
                  orient="auto"
                  markerUnits="userSpaceOnUse"
                >
                  <path d="M 0 0 L 10 5 L 0 10 z" fill={edgeTone(direction).hard} />
                </marker>
              ))}
              <marker
                id="traffic-arrow-selected"
                viewBox="0 0 10 10"
                refX="8.5"
                refY="5"
                markerWidth="10"
                markerHeight="10"
                orient="auto"
                markerUnits="userSpaceOnUse"
              >
                <path d="M 0 0 L 10 5 L 0 10 z" fill="#f5f5f5" />
              </marker>
            </defs>
            <g opacity="0.9" fontFamily="Maple Mono" fontSize="10">
              <text x="186" y="58" textAnchor="middle" fill="#737373">
                {t('admin.contests.trafficGraph.canvas.zones.ingress')}
              </text>
              <text x={VIEWBOX_WIDTH / 2} y="58" textAnchor="middle" fill="#737373">
                {t('admin.contests.trafficGraph.canvas.zones.victim')}
              </text>
              <text x={VIEWBOX_WIDTH - 186} y="58" textAnchor="middle" fill="#737373">
                {t('admin.contests.trafficGraph.canvas.zones.egress')}
              </text>
              <path
                d={`M 350 70 V ${CENTER_Y * 2 - 44}`}
                stroke="#404040"
                strokeWidth="1"
                opacity="0.45"
                vectorEffect="non-scaling-stroke"
              />
              <path
                d={`M ${VIEWBOX_WIDTH - 350} 70 V ${CENTER_Y * 2 - 44}`}
                stroke="#404040"
                strokeWidth="1"
                opacity="0.45"
                vectorEffect="non-scaling-stroke"
              />
            </g>
            {orderedLines.map((edge) => {
              const label = labelPlacements.get(edge.id);
              const selected = selectedEdge?.id === edge.id;
              const dimmed = focus && !focus.edgeIds.has(edge.id);
              return (
                <g key={edge.id} opacity={dimmed ? 0.12 : 1}>
                  <title>{`${edge.source} -> ${edge.target} · ${formatBytes(edge.bytes, 1)}`}</title>
                  <path
                    d={edge.path}
                    fill="none"
                    stroke={edge.tone.hard}
                    strokeWidth={selected ? 9 : 7}
                    opacity={selected ? 0.22 : 0.08 + edge.intensity * 0.1}
                    vectorEffect="non-scaling-stroke"
                  />
                  <path
                    d={edge.path}
                    fill="none"
                    stroke={edge.tone.soft}
                    strokeWidth={2.2 + edge.intensity * 3.2}
                    markerEnd={selected ? 'url(#traffic-arrow-selected)' : `url(#traffic-arrow-${edge.direction})`}
                    opacity={selected ? 0.98 : 0.82}
                    vectorEffect="non-scaling-stroke"
                  />
                  <path
                    d={edge.path}
                    fill="none"
                    stroke="transparent"
                    strokeWidth="18"
                    vectorEffect="non-scaling-stroke"
                    style={{ cursor: 'pointer' }}
                    onClick={() => handleSelectEdge(edge.id)}
                  />
                  {label ? (
                    <g
                      transform={`translate(${label.x + label.w / 2}, ${label.y + label.h / 2})`}
                      onClick={() => handleSelectEdge(edge.id)}
                      style={{ cursor: 'pointer' }}
                    >
                      <rect
                        x={-label.w / 2}
                        y={-label.h / 2}
                        width={label.w}
                        height={label.h}
                        rx={10}
                        fill="rgba(10,10,10,.95)"
                        stroke={selected ? edge.tone.hard : 'rgba(115,115,115,.35)'}
                        vectorEffect="non-scaling-stroke"
                      />
                      <text x="0" y="4" textAnchor="middle" fill="#d4d4d4" fontSize="10.2" fontFamily="Maple Mono">
                        {label.text}
                      </text>
                    </g>
                  ) : null}
                </g>
              );
            })}
            {allLayoutNodes.map((node) => {
              const pos = positions.get(node.id);
              if (!pos) return null;
              const isGhost = !activeNodeIds.has(node.id);
              const active = !isGhost && selectedNode?.id === node.id;
              const isVictim = node.kind === 'victim';
              const zoneColor = NODE_ZONE_COLORS[node.zone] || NODE_ZONE_COLORS.external;
              const dimmed = focus && !focus.nodeIds.has(node.id);
              const x = pos.x - pos.w / 2;
              const y = pos.y - pos.h / 2;
              const title = buildCompactNodeLabel(node);
              const meta = node.dominant_process
                ? `${formatBytes(node.bytes, 1)} · ${ellipsis(node.dominant_process, 11)}`
                : buildCompactNodeMeta(node, (count) =>
                    t('admin.contests.trafficGraph.rankings.connections', { count })
                  );
              return (
                <g
                  key={node.id}
                  transform={`translate(${x}, ${y})`}
                  onClick={isGhost ? undefined : () => handleSelectNode(node.id)}
                  style={{ cursor: isGhost ? 'default' : 'pointer' }}
                  opacity={isGhost ? 0.45 : dimmed ? 0.22 : 1}
                >
                  <title>
                    {`${node.label || node.ip} · ${formatBytes(node.bytes, 1)} · ${t('admin.contests.trafficGraph.rankings.connections', { count: node.connections || 0 })}`}
                  </title>
                  <rect
                    x={active ? -2.5 : 0}
                    y={active ? -2.5 : 0}
                    width={active ? pos.w + 5 : pos.w}
                    height={active ? pos.h + 5 : pos.h}
                    rx="15"
                    fill={isGhost ? 'rgba(24,24,27,0.7)' : isVictim ? 'rgba(89,126,247,.14)' : 'rgba(24,24,27,.94)'}
                    stroke={active ? '#f5f5f5' : isGhost ? 'rgba(100,100,100,0.55)' : zoneColor}
                    strokeWidth={active ? 1.7 : 1.1}
                    vectorEffect="non-scaling-stroke"
                  />
                  <circle
                    cx="18"
                    cy={pos.h / 2}
                    r={isVictim ? 9.5 : 8}
                    fill={isGhost ? 'rgba(55,55,62,0.7)' : 'rgba(10,10,10,0.55)'}
                    stroke={isGhost ? 'rgba(130,130,130,0.5)' : zoneColor}
                    vectorEffect="non-scaling-stroke"
                  />
                  <g
                    transform={`translate(18, ${pos.h / 2})`}
                    color={isGhost ? '#8a8a8a' : zoneColor}
                    pointerEvents="none"
                  >
                    <NodeGlyph zone={node.zone} />
                  </g>
                  <text
                    x="34"
                    y={pos.h / 2 - 4}
                    fill={isGhost ? '#707070' : '#f5f5f5'}
                    fontSize="10.7"
                    fontFamily="Maple Mono"
                  >
                    {title}
                  </text>
                  <text
                    x="34"
                    y={pos.h / 2 + 11}
                    fill={isGhost ? '#565656' : '#a3a3a3'}
                    fontSize="9.4"
                    fontFamily="Maple Mono"
                  >
                    {ellipsis(meta, 21)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </Card>
  );
}
