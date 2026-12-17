import { useTranslation } from 'react-i18next';
import { Modal } from '@/components/common';
import PodDiagnostics from '@/components/features/Admin/workloads/PodDiagnostics';
import RunLogPanel from '@/components/features/Admin/workloads/RunLogPanel';
import RunStatusBadge from '@/components/features/Admin/workloads/RunStatusBadge';
import useRunLogs from '@/components/features/Admin/workloads/useRunLogs';
import useRunLogAccess from '@/components/features/Admin/workloads/useRunLogAccess';
import useWorkloadStatus from '@/components/features/Admin/workloads/useWorkloadStatus';
import { runLogByOperation } from '@/components/features/Admin/workloads/runLogModel';
import { isStoppedStatus } from '@/components/features/Admin/workloads/runStatus';
import { formatDateTime } from '@/utils/format';

/** 生成器详情对话框,展示单个生成器实例的镜像、题目归属、生成统计与 Kubernetes 资源状态。 */
export default function GeneratorDetailDialog({ generator, onClose, loadStatus, loadRunLogs, runLogRoute, text, t }) {
  const { i18n } = useTranslation();
  const stopped = isStoppedStatus(generator?.status);
  const status = useWorkloadStatus(generator?.id, loadStatus, !stopped);
  const canReadLogs = useRunLogAccess(runLogRoute);
  const { logs } = useRunLogs({
    fetchLogs: () => loadRunLogs?.(generator?.id),
    reloadKey: generator?.id ?? '',
    enabled: canReadLogs,
  });
  if (!generator) return null;

  const formatTime = (value) => formatDateTime(value, i18n.language);
  const fields = [
    { key: 'id', value: generator.id },
    { key: 'name', value: generator.name || '-' },
    { key: 'challenge', value: generator.challenge_name || generator.challenge_id || '-' },
    { key: 'contest', value: generator.contest_id ?? '-' },
    { key: 'startTime', value: formatTime(generator.start_time) },
    { key: 'success', value: generator.success ?? 0 },
    { key: 'failure', value: generator.failure ?? 0 },
    { key: 'successLast', value: formatTime(generator.success_last) },
    { key: 'failureLast', value: formatTime(generator.failure_last) },
  ];

  return (
    <Modal isOpen={!!generator} onClose={onClose} title={text('detail.title', { id: generator.id })} size="lg">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-3">
          <RunStatusBadge status={generator.status} label={text(`status.${generator.status}`, generator.status)} />
          <span className="text-xs font-mono text-neutral-400 break-all">
            {text('detail.image')}: {generator.image || '-'}
          </span>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {fields.map((field) => (
            <div key={field.key} className="min-w-0 rounded-md border border-neutral-300/20 bg-black/20 px-3 py-2">
              <dt className="text-[11px] font-mono text-neutral-500">{text(`detail.${field.key}`)}</dt>
              <dd className="mt-1 font-mono text-sm text-neutral-50 break-all">{field.value}</dd>
            </div>
          ))}
        </dl>

        {!stopped && <PodDiagnostics {...status} />}

        {canReadLogs && (
          <RunLogPanel
            title={t('admin.runLogs.title')}
            subtitle={t('admin.runLogs.subtitle')}
            tabs={[
              { key: 'start', label: t('admin.runLogs.operations.start'), log: runLogByOperation(logs, 'start') },
              { key: 'stop', label: t('admin.runLogs.operations.stop'), log: runLogByOperation(logs, 'stop') },
            ]}
            emptyText={t('admin.runLogs.empty')}
          />
        )}
      </div>
    </Modal>
  );
}
