export const ANALYSIS_TABS = ['flags', 'indicators', 'http', 'dns', 'sessions', 'accesses', 'overlaps'];

export function evidenceOffset(evidence, startedAt) {
  const start = Date.parse(startedAt);
  const time = Date.parse(evidence?.time);
  return Number.isFinite(start) && Number.isFinite(time) ? time - start : null;
}

export function filterAnalysisRows(rows, { startedAt, window, currentWindow, nodeId, edge }) {
  return rows.filter((row) => {
    const evidence = row.evidence || row;
    if (nodeId && ![evidence.src_ip, evidence.dst_ip, row.ip].includes(nodeId)) return false;
    if (
      edge &&
      !(
        (evidence.src_ip === edge.source && evidence.dst_ip === edge.target) ||
        (evidence.src_ip === edge.target && evidence.dst_ip === edge.source)
      )
    )
      return false;
    if (!currentWindow) return true;
    const offset = evidenceOffset(evidence, startedAt);
    if (offset === null) return false;
    const end = evidenceOffset({ time: evidence.end_time || evidence.time }, startedAt);
    return offset < window.end && Math.max(offset, end ?? offset) >= window.start;
  });
}

export function victimOverlaps(overlaps, victimId) {
  return overlaps.filter((overlap) => overlap.teams?.some((team) => team.victim_ids?.includes(Number(victimId))));
}

const evidenceText = (evidence) => {
  if (!evidence) return '';
  return [evidence.src_ip, evidence.src_port, evidence.dst_ip, evidence.dst_port, evidence.protocol, evidence.capture]
    .filter(Boolean)
    .join(' ');
};

function analysisRowText(tab, row) {
  const common = evidenceText(row.evidence || row);
  switch (tab) {
    case 'flags':
      return [row.value, row.encoding, row.verified ? 'verified' : 'candidate', common].join(' ');
    case 'indicators':
      return [row.rule, row.level, row.detail, common].join(' ');
    case 'http':
      return [row.method, row.host, row.uri, row.status, row.content_type, common].join(' ');
    case 'dns':
      return [row.name, row.type, row.response ? 'response' : 'request', common].join(' ');
    case 'sessions':
      return [row.id, row.direction, row.packets, row.bytes, row.syn, row.rst, common].join(' ');
    case 'accesses':
      return [row.ip, row.source, row.capture].join(' ');
    case 'overlaps':
      return [row.ip, ...(row.teams || []).flatMap((team) => [team.team_id, ...(team.victim_ids || [])])].join(' ');
    default:
      return common;
  }
}

export function searchAnalysisRows(rows, tab, query) {
  const term = String(query || '')
    .trim()
    .toLowerCase();
  if (!term) return rows;
  return rows.filter((row) => analysisRowText(tab, row).toLowerCase().includes(term));
}

export function httpStatusClass(status) {
  const code = Number(status);
  if (!Number.isFinite(code) || code < 100 || code >= 600) return '';
  return `${Math.floor(code / 100)}xx`;
}

function rankCounts(values, limit = 6) {
  const counts = new Map();
  for (const value of values) {
    if (value === undefined || value === null || value === '') continue;
    const name = String(value);
    counts.set(name, (counts.get(name) || 0) + 1);
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, limit);
}

function groupSessionDirections(sessions) {
  const groups = new Map();
  for (const session of sessions) {
    const direction = session.direction || 'external';
    const group = groups.get(direction) || { name: direction, bytes: 0, packets: 0, count: 0 };
    group.bytes += session.bytes || 0;
    group.packets += session.packets || 0;
    group.count += 1;
    groups.set(direction, group);
  }
  return [...groups.values()].sort((a, b) => b.bytes - a.bytes || a.name.localeCompare(b.name));
}

export function buildAnalysisCharts(report, accesses = []) {
  const flags = report?.flags || [];
  const indicators = report?.indicators || [];
  const http = report?.http || [];
  const dns = report?.dns || [];
  const sessions = report?.sessions || [];
  const clients = accesses || [];
  const verifiedFlags = flags.filter((row) => row.verified).length;
  return {
    counts: {
      flags: flags.length,
      verifiedFlags,
      candidateFlags: flags.length - verifiedFlags,
      indicators: indicators.length,
      http: http.length,
      dns: dns.length,
      sessions: sessions.length,
      accesses: clients.length,
    },
    httpMethods: rankCounts(http.map((row) => row.method)),
    httpStatuses: rankCounts(http.map((row) => httpStatusClass(row.status))),
    httpHosts: rankCounts(http.map((row) => row.host)),
    dnsTypes: rankCounts(dns.map((row) => row.type)),
    dnsDomains: rankCounts(dns.map((row) => row.name)),
    indicatorRules: rankCounts(indicators.map((row) => row.rule)),
    flagEncodings: rankCounts(flags.map((row) => row.encoding)),
    flagStates: [
      { name: 'verified', count: verifiedFlags },
      { name: 'candidate', count: flags.length - verifiedFlags },
    ].filter((item) => item.count > 0),
    sessionDirections: groupSessionDirections(sessions),
    clientIPs: rankCounts(clients.map((row) => row.ip)),
  };
}

export function buildAnalysisMarkers(report, startedAt, totalDuration, limit = 120) {
  if (!report || !Number.isFinite(Date.parse(startedAt)) || !(totalDuration > 0)) return [];
  const markers = [];
  for (const row of report.flags || []) {
    const offset = evidenceOffset(row.evidence, startedAt);
    if (offset !== null && offset >= 0 && offset <= totalDuration) {
      markers.push({ offset, kind: 'flag', label: row.value, verified: !!row.verified });
    }
  }
  for (const row of report.indicators || []) {
    const offset = evidenceOffset(row.evidence, startedAt);
    if (offset !== null && offset >= 0 && offset <= totalDuration) {
      markers.push({ offset, kind: 'indicator', label: row.rule });
    }
  }
  markers.sort((a, b) => a.offset - b.offset || a.kind.localeCompare(b.kind));
  if (markers.length <= limit) return markers;
  const step = markers.length / limit;
  return Array.from({ length: limit }, (_, index) => markers[Math.floor(index * step)]);
}
