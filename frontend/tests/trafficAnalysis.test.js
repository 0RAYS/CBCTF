import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildAnalysisCharts,
  buildAnalysisMarkers,
  evidenceOffset,
  filterAnalysisRows,
  httpStatusClass,
  searchAnalysisRows,
  victimOverlaps,
} from '@/components/features/Admin/traffic/trafficAnalysisModel.js';

test('analysis filtering intersects half-open replay windows and matches reverse flows', () => {
  const startedAt = '2026-01-01T00:00:00Z';
  const row = (time, end_time, src_ip = 'a', dst_ip = 'b') => ({
    evidence: { time, end_time, src_ip, dst_ip },
  });
  const spanning = row(startedAt, '2026-01-01T00:00:02Z');
  const inside = row('2026-01-01T00:00:01Z', null, 'b', 'a');
  const outside = row('2026-01-01T00:00:02Z');
  const options = {
    startedAt,
    window: { start: 1000, end: 2000 },
    currentWindow: true,
    edge: { source: 'a', target: 'b' },
  };
  assert.deepEqual(filterAnalysisRows([spanning, inside, outside], options), [spanning, inside]);
  assert.deepEqual(filterAnalysisRows([inside], { ...options, nodeId: 'c' }), []);
  assert.equal(evidenceOffset(inside.evidence, startedAt), 1000);
  assert.equal(evidenceOffset(inside.evidence, undefined), null);
});

test('cross-team report excludes unrelated instances', () => {
  const related = {
    ip: '8.8.8.8',
    teams: [
      { team_id: 1, victim_ids: [42] },
      { team_id: 2, victim_ids: [99] },
    ],
  };
  assert.deepEqual(victimOverlaps([related, { teams: [{ victim_ids: [10] }] }], '42'), [related]);
});

test('analysis charts summarize report distributions and flag states', () => {
  const evidence = (time = '2026-01-01T00:00:01Z') => ({ time, src_ip: '1.1.1.1', dst_ip: '10.0.0.2' });
  const report = {
    flags: [
      { value: 'flag{a}', encoding: 'raw', verified: true, evidence: evidence() },
      { value: 'flag{b}', encoding: 'base64', verified: false, evidence: evidence() },
    ],
    indicators: [
      { rule: 'sql_injection', evidence: evidence() },
      { rule: 'sql_injection', evidence: evidence('2026-01-01T00:00:03Z') },
      { rule: 'port_scan', evidence: evidence() },
    ],
    http: [
      { method: 'GET', host: 'a.test', status: 200, evidence: evidence() },
      { method: 'GET', host: 'a.test', status: 404, evidence: evidence() },
      { method: 'POST', host: 'b.test', status: 500, evidence: evidence() },
    ],
    dns: [
      { name: 'a.test', type: 'A', response: false, evidence: evidence() },
      { name: 'a.test', type: 'AAAA', response: true, evidence: evidence() },
    ],
    sessions: [
      { direction: 'ingress', bytes: 100, packets: 2, evidence: evidence() },
      { direction: 'egress', bytes: 300, packets: 4, evidence: evidence() },
      { direction: 'ingress', bytes: 50, packets: 1, evidence: evidence() },
    ],
  };
  const charts = buildAnalysisCharts(report, [
    { ip: '8.8.8.8', time: evidence().time },
    { ip: '8.8.8.8', time: evidence().time },
    { ip: '9.9.9.9', time: evidence().time },
  ]);
  assert.equal(charts.counts.flags, 2);
  assert.equal(charts.counts.verifiedFlags, 1);
  assert.equal(charts.counts.candidateFlags, 1);
  assert.deepEqual(charts.httpMethods.map((item) => [item.name, item.count]), [
    ['GET', 2],
    ['POST', 1],
  ]);
  assert.deepEqual(charts.httpStatuses.map((item) => item.name).sort(), ['2xx', '4xx', '5xx']);
  assert.deepEqual(charts.httpHosts[0], { name: 'a.test', count: 2 });
  assert.deepEqual(charts.indicatorRules[0], { name: 'sql_injection', count: 2 });
  assert.deepEqual(charts.dnsTypes.map((item) => item.name).sort(), ['A', 'AAAA']);
  assert.deepEqual(charts.sessionDirections.map((item) => [item.name, item.bytes, item.count]), [
    ['egress', 300, 1],
    ['ingress', 150, 2],
  ]);
  assert.deepEqual(charts.clientIPs[0], { name: '8.8.8.8', count: 2 });
  assert.equal(httpStatusClass(204), '2xx');
  assert.equal(httpStatusClass(0), '');
  assert.equal(httpStatusClass(undefined), '');
  assert.deepEqual(buildAnalysisCharts(null, []).counts.flags, 0);
});

test('analysis search covers tab fields and evidence endpoints', () => {
  const rows = [
    { method: 'POST', host: 'admin.example', uri: '/login', evidence: { src_ip: '8.8.8.8' } },
    { method: 'GET', host: 'static.example', uri: '/app.js', evidence: { src_ip: '1.1.1.1' } },
  ];
  assert.equal(searchAnalysisRows(rows, 'http', '').length, 2);
  assert.deepEqual(searchAnalysisRows(rows, 'http', 'POST'), [rows[0]]);
  assert.deepEqual(searchAnalysisRows(rows, 'http', '8.8.8.8'), [rows[0]]);
  assert.deepEqual(searchAnalysisRows(rows, 'http', 'static'), [rows[1]]);
  const overlaps = [
    { ip: '8.8.8.8', teams: [{ team_id: 7, victim_ids: [42] }] },
  ];
  assert.deepEqual(searchAnalysisRows(overlaps, 'overlaps', '8.8'), overlaps);
  assert.deepEqual(searchAnalysisRows(overlaps, 'overlaps', 'team 9'), []);
});

test('analysis markers stay inside the capture timeline and fold excessive markers', () => {
  const startedAt = '2026-01-01T00:00:00Z';
  const evidence = (seconds) => ({ time: new Date(Date.parse(startedAt) + seconds * 1000).toISOString() });
  const report = {
    flags: [
      { value: 'flag{a}', evidence: evidence(2) },
      { value: 'flag{late}', evidence: evidence(20) },
    ],
    indicators: [
      { rule: 'port_scan', evidence: evidence(1) },
      { rule: 'sql_injection', evidence: evidence(3) },
    ],
  };
  const markers = buildAnalysisMarkers(report, startedAt, 10000);
  assert.deepEqual(
    markers.map((marker) => [marker.kind, marker.offset]),
    [
      ['indicator', 1000],
      ['flag', 2000],
      ['indicator', 3000],
    ]
  );
  assert.equal(buildAnalysisMarkers(report, startedAt, 0).length, 0);
  assert.equal(buildAnalysisMarkers(report, '', 10000).length, 0);
  const many = { flags: Array.from({ length: 20 }, (_, index) => ({ value: `flag{${index}}`, evidence: evidence(index + 1) })), indicators: [] };
  assert.equal(buildAnalysisMarkers(many, startedAt, 30000, 5).length, 5);
});
