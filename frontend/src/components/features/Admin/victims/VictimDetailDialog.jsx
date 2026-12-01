import { useTranslation } from 'react-i18next';
import { Modal } from '@/components/common';
import PodDiagnostics from '@/components/features/Admin/workloads/PodDiagnostics';
import RunLogPanel from '@/components/features/Admin/workloads/RunLogPanel';
import useRunLogs from '@/components/features/Admin/workloads/useRunLogs';
import useRunLogAccess from '@/components/features/Admin/workloads/useRunLogAccess';
import { runLogByOperation } from '@/components/features/Admin/workloads/runLogModel';
import VictimAddressList from '@/components/features/Admin/victims/VictimAddressList';
import RunStatusBadge from '@/components/features/Admin/workloads/RunStatusBadge';
import { victimMode, victimModeStyle } from '@/components/features/Admin/victims/victimMode';
import useVictimPods from '@/components/features/Admin/victims/useVictimPods';
import { isStoppedStatus } from '@/components/features/Admin/workloads/runStatus';

/** 靶机详情对话框,展示单个靶机实例的归属、形态、状态、访问地址与 Kubernetes 资源状态。 */
export default function VictimDetailDialog({
  victim,
  onClose,
  loadPods,
  loadRunLogs,
  runLogRoute,
  translationKey = 'admin.victims',
}) {
  const { t, i18n } = useTranslation();
  const status = useVictimPods({ victim, loadPods, translationKey });
  const canReadLogs = useRunLogAccess(runLogRoute);
  const { logs } = useRunLogs({
    fetchLogs: () => loadRunLogs?.(victim?.id),
    reloadKey: victim?.id ?? '',
    enabled: canReadLogs,
  });
  if (!victim) return null;

  const mode = victimMode(victim);
  const style = victimModeStyle(victim);
  const stopped = isStoppedStatus(victim.status);
  const formatTime = (value) => (value ? new Date(value).toLocaleString(i18n.language || 'en-US') : '-');
  const remaining = victim.remaining;
  const remainingText =
    remaining > 0
      ? `${Math.floor(remaining / 3600)}h ${Math.floor((remaining % 3600) / 60)}m ${Math.floor(remaining % 60)}s`
      : t(`${translationKey}.status.stopped`);

  const fields = [
    { key: 'id', value: victim.id },
    { key: 'contest', value: victim.contest_id ?? '-' },
    { key: 'challenge', value: victim.challenge || '-' },
    { key: 'team', value: victim.team || '-' },
    { key: 'user', value: victim.user || '-' },
    { key: 'startTime', value: formatTime(victim.start) },
    { key: 'remaining', value: remainingText },
  ];

  return (
    <Modal isOpen={!!victim} onClose={onClose} title={t(`${translationKey}.detail.title`, { id: victim.id })} size="lg">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`inline-block px-2 py-0.5 rounded border text-xs font-mono ${style.chip}`}
            title={t(`${translationKey}.mode.${mode}`)}
          >
            {t(`${translationKey}.mode.${mode}`)}
          </span>
          <RunStatusBadge
            status={victim.status}
            label={t(`${translationKey}.statusBadge.${victim.status}`, victim.status)}
          />
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {fields.map((field) => (
            <div key={field.key} className="min-w-0 rounded-md border border-neutral-300/20 bg-black/20 px-3 py-2">
              <dt className="text-[11px] font-mono text-neutral-500">{t(`${translationKey}.detail.${field.key}`)}</dt>
              <dd className="mt-1 font-mono text-sm text-neutral-50 break-all">{field.value}</dd>
            </div>
          ))}
        </dl>

        <div>
          <div className="p-1 text-neutral-400 text-xs">{t(`${translationKey}.detail.address`)}</div>
          <VictimAddressList addresses={victim.remote || []} translationKey={translationKey} />
        </div>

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
