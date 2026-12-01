import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, Chip, EmptyState, Tabs } from '@/components/common';
import { formatLogDateTime, formatLogTime } from '@/components/features/Admin/workloads/runLogModel';

const LEVEL_CLASSES = {
  info: 'text-neutral-300',
  warn: 'text-amber-300',
  error: 'text-red-400',
};

// RunLogLines renders the lines of one run, the newest one first.
export function RunLogLines({ entries = [], language, emptyText }) {
  if (entries.length === 0) {
    return <div className="text-sm font-mono text-neutral-500">{emptyText}</div>;
  }
  return (
    <div className="max-h-80 overflow-y-auto pr-1">
      {entries.map((entry, index) => (
        <div key={`${entry.time}-${index}`} className="flex gap-3 border-b border-neutral-300/5 py-1.5">
          <span className="shrink-0 font-mono text-xs text-neutral-500">{formatLogTime(entry.time, language)}</span>
          <span className={`break-all font-mono text-xs leading-5 ${LEVEL_CLASSES[entry.level] || LEVEL_CLASSES.info}`}>
            {entry.message}
          </span>
        </div>
      ))}
    </div>
  );
}

// RunLogPanel shows the log of every operation of one target.
export default function RunLogPanel({ title, subtitle, tabs = [], emptyText, className = '' }) {
  const { t, i18n } = useTranslation();
  const [selected, setSelected] = useState(null);
  const tab = selected && tabs.some((item) => item.key === selected) ? selected : tabs[0]?.key;
  const active = tabs.find((item) => item.key === tab)?.log || null;
  const entries = active?.entries ? [...active.entries].reverse() : [];

  return (
    <Card variant="default" padding="md" className={className}>
      <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
        <div>
          <h2 className="text-lg font-mono text-neutral-50">{title}</h2>
          {subtitle && <p className="mt-2 text-sm font-mono text-neutral-400 leading-6">{subtitle}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {active?.source === 'scheduled' && (
            <Chip
              label={t('admin.runLogs.scheduled')}
              variant="tag"
              size="sm"
              colorClass="border-neutral-300/30 text-neutral-300"
            />
          )}
          {active && (
            <Chip
              label={active.running ? t('admin.runLogs.running') : t('admin.runLogs.finished')}
              variant="tag"
              size="sm"
              colorClass={
                active.running ? 'border-geek-400/50 text-geek-400' : 'border-neutral-300/30 text-neutral-300'
              }
            />
          )}
        </div>
      </div>
      {tabs.length > 1 && (
        <Tabs
          items={tabs.map((item) => ({ key: item.key, label: item.label }))}
          value={tab}
          onChange={setSelected}
          variant="compact"
          wrapperClassName="mb-4"
        />
      )}
      {!active ? (
        <EmptyState title={emptyText || t('admin.runLogs.empty')} />
      ) : (
        <>
          <div className="text-xs font-mono text-neutral-500 mb-2">
            {t('admin.runLogs.startedAt', { time: formatLogDateTime(active.started_at, i18n.language) })}
          </div>
          <RunLogLines entries={entries} language={i18n.language} emptyText={t('admin.runLogs.noLines')} />
        </>
      )}
    </Card>
  );
}
