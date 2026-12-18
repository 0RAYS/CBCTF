import { formatBytes } from '@/utils/format.js';

export const DEFAULT_SLICE_MS = 1000;
export const MIN_SLICE_MS = 1;
export const INPUT_STEP_MS = 100;
export const PLAYBACK_SPEEDS = [0.5, 1, 2, 4];
export const TRAFFIC_DIRECTION_ORDER = ['ingress', 'egress', 'internal', 'external'];
export const SERIES_ACCENT = '#597ef7';

// Direction tones stay in the platform's blue/neutral palette: the accent marks
// ingress traffic and neutral steps separate the remaining directions.
const DIRECTION_TONES = {
  ingress: { color: '#597ef7', hard: '#597ef7', soft: 'rgba(89,126,247,0.34)' },
  egress: { color: '#c2c2c2', hard: '#c2c2c2', soft: 'rgba(194,194,194,0.32)' },
  internal: { color: '#8a8a8a', hard: '#8a8a8a', soft: 'rgba(138,138,138,0.38)' },
  external: { color: '#5e5e5e', hard: '#5e5e5e', soft: 'rgba(94,94,94,0.48)' },
};

export const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

export const formatDurationMs = (value) => {
  const durationMs = Number(value || 0);
  if (durationMs < 1000) return `${durationMs} ms`;
  if (durationMs < 60000) return `${(durationMs / 1000).toFixed(durationMs % 1000 === 0 ? 0 : 2)} s`;
  const minutes = Math.floor(durationMs / 60000);
  const seconds = (durationMs % 60000) / 1000;
  if (seconds === 0) return `${minutes}m`;
  return `${minutes}m ${seconds.toFixed(seconds % 1 === 0 ? 0 : 2)}s`;
};

export const ellipsis = (value, length = 18) => {
  const text = value || '';
  return text.length > length ? `${text.slice(0, length)}...` : text;
};

const estimateTagChipWidth = (label) => Math.max(56, Math.ceil(String(label || '').length * 7.4 + 24));

export const resolveVisibleInlineItems = (items, containerWidth) => {
  if (!items.length) return { visibleItems: [], hiddenItems: [] };
  if (!containerWidth || containerWidth < 120) return { visibleItems: items, hiddenItems: [] };
  const gap = 8;
  let usedWidth = 0;
  let visibleCount = 0;
  for (let index = 0; index < items.length; index += 1) {
    const chipWidth = estimateTagChipWidth(items[index]);
    const remaining = items.length - index - 1;
    const additionalGap = visibleCount > 0 ? gap : 0;
    const reserveWidth = remaining > 0 ? gap + estimateTagChipWidth(`+${remaining}`) : 0;
    if (usedWidth + additionalGap + chipWidth + reserveWidth > containerWidth) break;
    usedWidth += additionalGap + chipWidth;
    visibleCount = index + 1;
  }
  if (visibleCount === 0) visibleCount = Math.min(1, items.length);
  return { visibleItems: items.slice(0, visibleCount), hiddenItems: items.slice(visibleCount) };
};

export const edgeTone = (direction) => DIRECTION_TONES[direction] || DIRECTION_TONES.internal;

export const directionColor = (direction) => edgeTone(direction).color;

export const edgeChipClass = (direction) => {
  if (direction === 'ingress') return 'border-geek-400/30 bg-geek-400/10 text-geek-300';
  if (direction === 'egress') return 'border-neutral-300/30 bg-neutral-300/10 text-neutral-200';
  if (direction === 'external') return 'border-neutral-500/40 bg-neutral-500/15 text-neutral-300';
  return 'border-neutral-400/40 bg-neutral-400/10 text-neutral-300';
};

export const buildCompactNodeLabel = (node) => {
  if (node.service) return ellipsis(node.service, 16);
  if (node.kind === 'victim') return ellipsis(node.label || node.ip || node.id, 16);
  return ellipsis(node.ip || node.label || node.id, 16);
};

export const formatProcessLabel = (process) => {
  if (!process) return '';
  const name = process.process_name || process.dominant_process || '';
  if (name && process.pid) return `${name} (${process.pid})`;
  if (name) return name;
  if (process.pid) return `PID ${process.pid}`;
  return '';
};

export const formatProcessGeo = (process) => {
  if (!process) return '';
  const parts = [];
  if (process.geoip_city && process.geoip_country_code)
    parts.push(`${process.geoip_city}, ${process.geoip_country_code}`);
  else if (process.geoip_country_name) parts.push(process.geoip_country_name);
  else if (process.geoip_country_code) parts.push(process.geoip_country_code);
  if (process.geoip_as_org) parts.push(process.geoip_as_org);
  else if (process.geoip_asn) parts.push(`AS${process.geoip_asn}`);
  return parts.join(' · ');
};

export const buildCompactNodeMeta = (node, formatConnections = (count) => `${count} conn`) => {
  const process = node.dominant_process || formatProcessLabel((node.processes || [])[0]);
  if (process) return ellipsis(process, 22);
  if (node.service) return ellipsis(node.ip || node.id, 22);
  return `${formatBytes(node.bytes, 1)} / ${formatConnections(node.connections || 0)}`;
};

export const sanitizeSlice = (value) => Math.max(MIN_SLICE_MS, Math.round(Number(value) || 0));

export const trafficSlicePresets = (totalDuration, availableSlices = [], currentSlice = DEFAULT_SLICE_MS) => {
  const values = new Set();
  for (const candidate of availableSlices || []) {
    const value = Math.round(Number(candidate) || 0);
    if (value > 0 && (!totalDuration || value <= totalDuration)) values.add(value);
  }
  if (currentSlice > 0) values.add(Math.round(currentSlice));
  if (totalDuration > 0) values.add(totalDuration);
  if (!values.size) values.add(DEFAULT_SLICE_MS);
  return [...values].sort((a, b) => a - b);
};

export const buildDirectionShares = (summary = {}) => {
  const values = {
    ingress: summary.ingress_bytes || 0,
    egress: summary.egress_bytes || 0,
    internal: summary.internal_bytes || 0,
    external: summary.external_bytes || 0,
  };
  const total = Object.values(values).reduce((sum, value) => sum + value, 0);
  return TRAFFIC_DIRECTION_ORDER.map((direction) => ({
    direction,
    bytes: values[direction],
    ratio: total > 0 ? values[direction] / total : 0,
  }));
};

export const sampleTimeline = (timeline, bucketMs = 1000, maxBars = 120) => {
  if (!timeline?.length) return [];
  const step = bucketMs > 0 ? bucketMs : 1000;
  const groupSize = Math.max(1, Math.ceil(timeline.length / Math.max(1, maxBars)));
  const samples = [];
  for (let index = 0; index < timeline.length; index += groupSize) {
    const group = timeline.slice(index, index + groupSize);
    const sample = {
      startMs: group[0].timestamp_ms,
      endMs: group[group.length - 1].timestamp_ms + step,
      bytes: 0,
      packets: 0,
      connections: 0,
      ingress_bytes: 0,
      egress_bytes: 0,
      internal_bytes: 0,
      external_bytes: 0,
    };
    for (const bucket of group) {
      sample.bytes += bucket.bytes || 0;
      sample.packets += bucket.packets || 0;
      sample.connections += bucket.connections || 0;
      sample.ingress_bytes += bucket.ingress_bytes || 0;
      sample.egress_bytes += bucket.egress_bytes || 0;
      sample.internal_bytes += bucket.internal_bytes || 0;
      sample.external_bytes += bucket.external_bytes || 0;
    }
    samples.push(sample);
  }
  return samples;
};

export const timelineSampleParts = (sample) =>
  TRAFFIC_DIRECTION_ORDER.map((direction) => ({
    direction,
    value: sample[`${direction}_bytes`] || 0,
  })).filter((part) => part.value > 0);

export function buildTrafficFocus(edges, focusNodeId, focusEdgeId) {
  if (focusEdgeId) {
    const edge = edges.find((item) => item.id === focusEdgeId);
    if (edge) return { nodeIds: new Set([edge.source, edge.target]), edgeIds: new Set([edge.id]) };
  }
  if (focusNodeId) {
    const nodeIds = new Set([focusNodeId]);
    const edgeIds = new Set();
    for (const edge of edges) {
      if (edge.source === focusNodeId || edge.target === focusNodeId) {
        edgeIds.add(edge.id);
        nodeIds.add(edge.source);
        nodeIds.add(edge.target);
      }
    }
    return { nodeIds, edgeIds };
  }
  return null;
}

export function filterTraffic(topology, universeNodes, protocolFilter) {
  const rawNodes = topology?.nodes || [];
  const rawEdges = topology?.edges || [];
  const allProtocols = [...new Set([...rawNodes, ...rawEdges].flatMap((item) => item.protocols || []))].sort();
  const universeProtocols = universeNodes
    ? [...new Set(universeNodes.flatMap((node) => node.protocols || []))].sort()
    : allProtocols;
  const nodes = protocolFilter.size
    ? rawNodes.filter((node) => (node.protocols || []).some((p) => protocolFilter.has(p)))
    : rawNodes;
  const visibleNodeIds = new Set(nodes.map((node) => node.id));
  const edges = protocolFilter.size
    ? rawEdges.filter(
        (edge) =>
          (edge.protocols || []).some((p) => protocolFilter.has(p)) &&
          visibleNodeIds.has(edge.source) &&
          visibleNodeIds.has(edge.target)
      )
    : rawEdges;
  // Filtering affects the graph only; summary and rankings remain server aggregates.
  return { nodes, edges, universeProtocols, activeProtocolSet: new Set(allProtocols) };
}

export function resolveTrafficSelection(nodes, edges, selectedNodeId, selectedEdgeId) {
  return {
    selectedEdge: edges.find((edge) => edge.id === selectedEdgeId) || edges[0] || null,
    selectedNode:
      nodes.find((node) => node.id === selectedNodeId) ||
      nodes.find((node) => node.kind === 'victim') ||
      nodes[0] ||
      null,
  };
}
