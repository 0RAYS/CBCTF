import { useTranslation } from 'react-i18next';
import { Card, Chip, EmptyState } from '@/components/common';
import { formatLogDateTime } from '@/components/features/Admin/workloads/runLogModel';
import { RunLogLines } from '@/components/features/Admin/workloads/RunLogPanel';

// RunLogList shows the recent runs of the platform.
export default function RunLogList({ logs = [], title, subtitle, emptyText }) {
  const { t, i18n } = useTranslation();

  return (
    <Card variant="default" padding="md">
      <div className="mb-4">
        <h2 className="text-lg font-mono text-neutral-50">{title}</h2>
        {subtitle && <p className="mt-2 text-sm font-mono text-neutral-400 leading-6">{subtitle}</p>}
      </div>
      {logs.length === 0 ? (
        <EmptyState title={emptyText || t('admin.runLogs.recent.empty')} />
      ) : (
        <div className="space-y-3">
          {logs.map((log) => (
            <div
              key={`${log.target}-${log.operation}`}
              className="rounded-md border border-neutral-300/15 bg-black/20 p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="font-mono text-sm text-neutral-100 break-all">{log.target}</span>
                  <Chip
                    label={t(`admin.runLogs.operations.${log.operation}`, log.operation)}
                    variant="tag"
                    size="sm"
                    colorClass="border-neutral-300/30 text-neutral-300"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-neutral-500">
                    {formatLogDateTime(log.started_at, i18n.language)}
                  </span>
                  <Chip
                    label={log.running ? t('admin.runLogs.running') : t('admin.runLogs.finished')}
                    variant="tag"
                    size="sm"
                    colorClass={
                      log.running ? 'border-geek-400/50 text-geek-400' : 'border-neutral-300/30 text-neutral-300'
                    }
                  />
                </div>
              </div>
              <RunLogLines
                entries={[...log.entries].reverse()}
                language={i18n.language}
                emptyText={t('admin.runLogs.noLines')}
              />
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
