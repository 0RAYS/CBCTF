import { useMemo, useState } from 'react';
import {
  IconAlertTriangle,
  IconFlag,
  IconLink,
  IconNetwork,
  IconSearch,
  IconSitemap,
  IconUser,
  IconWorld,
} from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { Button, Card } from '@/components/common';
import Checkbox from '@/components/common/Checkbox.jsx';
import TrafficAnalysisCharts from '@/components/features/Admin/traffic/TrafficAnalysisCharts.jsx';
import TrafficSourceIssues from '@/components/features/Admin/traffic/TrafficSourceIssues.jsx';
import {
  ANALYSIS_TABS,
  evidenceOffset,
  filterAnalysisRows,
  searchAnalysisRows,
  victimOverlaps,
} from '@/components/features/Admin/traffic/trafficAnalysisModel.js';
import { directionColor, formatDurationMs } from '@/components/features/Admin/traffic/trafficPresentation.js';
import { formatBytes } from '@/utils/format';

const PREFIX = 'admin.contests.trafficGraph.analysis';
const PAGE_SIZE = 20;
const TAB_ICONS = {
  flags: IconFlag,
  indicators: IconAlertTriangle,
  http: IconWorld,
  dns: IconNetwork,
  sessions: IconSitemap,
  accesses: IconUser,
  overlaps: IconLink,
};

const statusTone = (status) => {
  const code = Number(status);
  if (code >= 500) return 'border-red-400/40 bg-red-400/10 text-red-300';
  if (code >= 400) return 'border-amber-400/40 bg-amber-400/10 text-amber-200';
  if (code >= 300) return 'border-sky-400/40 bg-sky-400/10 text-sky-300';
  if (code >= 200) return 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300';
  return 'border-neutral-600 bg-black/20 text-neutral-300';
};

function DetailChip({ children, tone = 'border-neutral-600 bg-black/20 text-neutral-300' }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[11px] ${tone}`}>
      {children}
    </span>
  );
}

function EvidenceMeta({ evidence, startedAt, locale }) {
  if (!evidence?.time) return null;
  const offset = evidenceOffset(evidence, startedAt);
  const absolute = new Date(evidence.time);
  return (
    <div className="mt-2 min-w-0 break-all text-[11px] text-neutral-500">
      {evidence.src_ip ? (
        <div className="font-mono text-neutral-400">
          {evidence.src_ip}
          {evidence.src_port ? `:${evidence.src_port}` : ''} → {evidence.dst_ip}
          {evidence.dst_port ? `:${evidence.dst_port}` : ''} · {evidence.protocol}
        </div>
      ) : null}
      <div className="font-mono">{evidence.capture}</div>
      <time dateTime={evidence.time}>
        {Number.isFinite(absolute.getTime()) ? absolute.toLocaleString(locale) : evidence.time}
        {offset !== null && offset >= 0 ? ` · T+${formatDurationMs(offset)}` : ''}
      </time>
      {evidence.end_time && evidence.end_time !== evidence.time ? (
        <time className="block" dateTime={evidence.end_time}>
          → {new Date(evidence.end_time).toLocaleString(locale)}
        </time>
      ) : null}
    </div>
  );
}

export default function TrafficAnalysisPanel({
  analysis,
  topology,
  victimId,
  contestId,
  selectedNodeId,
  selectedEdge,
  onSeek,
}) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language || 'en-US';
  const [tab, setTab] = useState('flags');
  const [currentWindow, setCurrentWindow] = useState(false);
  const [selectedOnly, setSelectedOnly] = useState(false);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const report = analysis.data?.report;
  const accesses = useMemo(() => analysis.data?.accesses || [], [analysis.data]);
  const overlaps = useMemo(() => victimOverlaps(analysis.overlaps || [], victimId), [analysis.overlaps, victimId]);
  const rows = useMemo(() => {
    const source = tab === 'accesses' ? accesses : tab === 'overlaps' ? overlaps : report?.[tab] || [];
    const filtered =
      tab === 'overlaps'
        ? source
        : filterAnalysisRows(source, {
            startedAt: topology?.started_at,
            window: topology?.window || { start: 0, end: 0 },
            currentWindow,
            nodeId: selectedOnly ? selectedNodeId : '',
            edge: selectedOnly && !selectedNodeId ? selectedEdge : null,
          });
    return searchAnalysisRows(filtered, tab, query);
  }, [tab, accesses, overlaps, report, topology, currentWindow, selectedOnly, selectedNodeId, selectedEdge, query]);
  // The page belongs to the filters it was chosen for, so a new filter set starts over before the render is committed.
  const filterScope = `${tab}|${currentWindow}|${selectedOnly}|${selectedNodeId}|${selectedEdge?.id}|${victimId}|${query}`;
  const [seenFilterScope, setSeenFilterScope] = useState(filterScope);
  if (seenFilterScope !== filterScope) {
    setSeenFilterScope(filterScope);
    setPage(0);
  }
  const lastPage = Math.max(0, Math.ceil(rows.length / PAGE_SIZE) - 1);
  const currentPage = Math.min(page, lastPage);
  const visible = rows.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);
  const label = (key, options) => t(`${PREFIX}.${key}`, options);
  const totalDuration = topology?.total_duration || 0;

  const renderDetails = (row) => {
    switch (tab) {
      case 'flags':
        return (
          <>
            <code className="block whitespace-pre-wrap break-all text-sm text-geek-300">{row.value}</code>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <DetailChip
                tone={
                  row.verified
                    ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300'
                    : 'border-amber-400/40 bg-amber-400/10 text-amber-200'
                }
              >
                {label(row.verified ? 'verified' : 'candidate')}
              </DetailChip>
              <DetailChip>{row.encoding}</DetailChip>
            </div>
          </>
        );
      case 'indicators':
        return (
          <>
            <div className="flex flex-wrap items-center gap-1.5">
              <strong className="text-neutral-100">{label(`rules.${row.rule}`, { defaultValue: row.rule })}</strong>
              <DetailChip
                tone={
                  row.level === 'suspicious'
                    ? 'border-amber-400/40 bg-amber-400/10 text-amber-200'
                    : 'border-neutral-600 bg-black/20 text-neutral-300'
                }
              >
                {row.level}
              </DetailChip>
            </div>
            <span className="mt-1 block break-all font-mono text-neutral-300">{row.detail}</span>
          </>
        );
      case 'http':
        return (
          <>
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              {row.method ? <DetailChip>{row.method}</DetailChip> : null}
              {row.status ? <DetailChip tone={statusTone(row.status)}>{row.status}</DetailChip> : null}
              <strong className="break-all font-mono text-neutral-100">{row.host}</strong>
            </div>
            <span className="mt-1 block break-all font-mono text-neutral-300">{row.uri || '--'}</span>
            {row.content_type ? (
              <span className="mt-1 block break-all text-[11px] text-neutral-500">{row.content_type}</span>
            ) : null}
          </>
        );
      case 'dns':
        return (
          <>
            <code className="block break-all font-mono text-neutral-100">{row.name}</code>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <DetailChip>{row.type}</DetailChip>
              <DetailChip
                tone={
                  row.response
                    ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300'
                    : 'border-sky-400/40 bg-sky-400/10 text-sky-300'
                }
              >
                {label(row.response ? 'response' : 'request')}
              </DetailChip>
            </div>
          </>
        );
      case 'sessions':
        return (
          <>
            <div className="flex flex-wrap items-center gap-1.5">
              <DetailChip>
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-[2px]"
                  style={{ backgroundColor: directionColor(row.direction) }}
                />
                {label(`directions.${row.direction || 'external'}`, {
                  defaultValue: row.direction || 'external',
                })}
              </DetailChip>
              <span className="font-mono text-neutral-100">{formatBytes(row.bytes, 1)}</span>
              <span className="text-neutral-400">{label('packets', { count: row.packets })}</span>
            </div>
            <div className="mt-1 font-mono text-[11px] text-neutral-400">
              SYN {row.syn} / RST {row.rst}
            </div>
          </>
        );
      case 'accesses':
        return (
          <div className="flex flex-wrap items-center gap-1.5">
            <code className="font-mono text-neutral-100">{row.ip}</code>
            <DetailChip>{label(`sources.${row.source}`, { defaultValue: row.source })}</DetailChip>
          </div>
        );
      case 'overlaps':
        return (
          <>
            <code className="font-mono text-neutral-100">{row.ip}</code>
            <div className="mt-1.5 grid gap-1 text-neutral-400">
              {(row.teams || []).map((team) => (
                <span key={team.team_id} className="flex flex-wrap gap-x-2">
                  <span>{label('team', { id: team.team_id })}</span>
                  <span>{label('victims', { ids: team.victim_ids?.join(', ') })}</span>
                  <time>{team.first_seen}</time>
                </span>
              ))}
            </div>
          </>
        );
      default:
        return null;
    }
  };

  return (
    <Card className="min-w-0 rounded-md border-neutral-600 bg-neutral-900" padding="sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-mono text-neutral-50">{label('title')}</h3>
          <p className="mt-1 text-xs text-neutral-400">{label('scope')}</p>
        </div>
        <Button
          size="sm"
          className="!h-8 !px-3"
          onClick={analysis.refresh}
          disabled={analysis.loading || analysis.overlapsLoading}
        >
          {label('refresh')}
        </Button>
      </div>
      {analysis.loading ? (
        <p role="status" className="mt-3 text-sm text-neutral-400">
          {label('loading')}
        </p>
      ) : null}
      {analysis.error ? (
        <p role="alert" className="mt-3 text-sm text-red-300">
          {label('error')}
        </p>
      ) : null}
      {report ? (
        <>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-neutral-400">
            <span>{label(analysis.data.archived ? 'archived' : 'live')}</span>
            <span>
              {label('packets', { count: report.packets })} · {formatBytes(report.bytes, 1)}
            </span>
            {report.truncated ? <span className="text-amber-300">{label('truncated')}</span> : null}
          </div>
          {report.warnings?.length ? (
            <details className="mt-3 rounded-lg border border-amber-400/30 p-2 text-xs text-amber-200">
              <summary className="cursor-pointer">{label('warnings', { count: report.warnings.length })}</summary>
              <ul className="mt-2 list-inside list-disc">
                {report.warnings.map((warning) => (
                  <li key={warning} className="break-all">
                    {label(`warningCodes.${warning}`, { defaultValue: warning })}
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
          <TrafficSourceIssues issues={report.source_issues} />
          <div className="mt-4">
            <TrafficAnalysisCharts report={report} accesses={accesses} />
          </div>
          <div className="mt-4 rounded-lg border border-neutral-700/80 bg-black/20 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-mono text-neutral-300">{label('evidence.title')}</div>
              <div className="relative w-full max-w-xs">
                <IconSearch
                  size={14}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-500"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={label('evidence.search')}
                  aria-label={label('evidence.search')}
                  className="h-8 w-full rounded-md border border-neutral-600 bg-neutral-900/60 pl-8 pr-2.5 text-xs text-neutral-100 placeholder:text-neutral-500 focus-visible:border-geek-400 focus-visible:outline-none"
                />
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5" role="tablist" aria-label={label('title')}>
              {ANALYSIS_TABS.filter((key) => key !== 'overlaps' || contestId).map((key) => {
                const TabIcon = TAB_ICONS[key];
                const countValue =
                  key === 'accesses'
                    ? accesses.length
                    : key === 'overlaps'
                      ? overlaps.length
                      : report[key]?.length || 0;
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={tab === key}
                    onClick={() => setTab(key)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
                      tab === key
                        ? 'border-geek-400/60 bg-geek-400/10 text-geek-300'
                        : 'border-neutral-600 text-neutral-300 hover:border-neutral-500'
                    }`}
                  >
                    <TabIcon size={14} aria-hidden="true" />
                    {label(`tabs.${key}`)}
                    <span className="font-mono text-[11px] text-neutral-500">{countValue}</span>
                  </button>
                );
              })}
            </div>
            {tab !== 'overlaps' ? (
              <div className="mt-3 flex flex-wrap gap-4 text-xs">
                <Checkbox
                  label={label('currentWindow')}
                  checked={currentWindow}
                  disabled={!topology?.started_at}
                  onChange={(event) => setCurrentWindow(event.target.checked)}
                />
                <Checkbox
                  label={label('selectedOnly')}
                  checked={selectedOnly}
                  disabled={!selectedNodeId && !selectedEdge}
                  onChange={(event) => setSelectedOnly(event.target.checked)}
                />
              </div>
            ) : (
              <p className="mt-2 text-xs text-amber-200">{label('overlapHint')}</p>
            )}
            {tab === 'overlaps' && analysis.overlapsLoading ? (
              <p role="status" className="mt-2 text-xs text-neutral-400">
                {label('loading')}
              </p>
            ) : null}
            {tab === 'overlaps' && analysis.overlapsError ? (
              <p role="alert" className="mt-2 text-xs text-red-300">
                {label('overlapError')}
              </p>
            ) : null}
            <div
              className="mt-3 grid max-h-[30rem] gap-2 overflow-y-auto pr-1"
              role="tabpanel"
              aria-label={label(`tabs.${tab}`)}
            >
              {visible.map((row, index) => {
                const evidence = row.evidence || row;
                const offset = evidenceOffset(evidence, topology?.started_at);
                return (
                  <article
                    key={`${tab}-${currentPage}-${index}`}
                    className="min-w-0 rounded-lg border border-neutral-700 bg-neutral-900/60 p-3 text-xs"
                  >
                    <div className="break-words">{renderDetails(row)}</div>
                    <div className="mt-2 flex flex-wrap items-end justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        {tab === 'overlaps' ? null : (
                          <EvidenceMeta evidence={evidence} startedAt={topology?.started_at} locale={locale} />
                        )}
                      </div>
                      {tab !== 'overlaps' ? (
                        <Button
                          size="sm"
                          className="!h-8 !px-3"
                          disabled={offset === null || offset < 0 || offset >= totalDuration}
                          onClick={() => onSeek(offset)}
                        >
                          {label('seek')}
                        </Button>
                      ) : null}
                    </div>
                  </article>
                );
              })}
              {!rows.length && !analysis.overlapsLoading && !(tab === 'overlaps' && analysis.overlapsError) ? (
                <p className="py-6 text-center text-sm text-neutral-400">{label('empty')}</p>
              ) : null}
            </div>
            <div className="mt-3 flex items-center justify-end gap-3 text-xs text-neutral-400">
              <Button
                size="sm"
                className="!h-8 !px-3"
                disabled={currentPage === 0}
                onClick={() => setPage(currentPage - 1)}
              >
                {label('previous')}
              </Button>
              <span className="font-mono">
                {currentPage + 1} / {lastPage + 1} · {rows.length}
              </span>
              <Button
                size="sm"
                className="!h-8 !px-3"
                disabled={currentPage === lastPage}
                onClick={() => setPage(currentPage + 1)}
              >
                {label('next')}
              </Button>
            </div>
          </div>
        </>
      ) : null}
    </Card>
  );
}
