import { useTranslation } from 'react-i18next';
import {
  downloadVictimTraffic,
  getVictimPodLogs,
  getVictimPods,
  getVictims,
  getVictimTraffic,
  stopVictims,
} from '@/api/admin/victims';
import { getUserList } from '@/api/admin/user';
import { getChallengeList } from '@/api/admin/challenge';
import { getAdminVictimRunLogs, getAdminVictimRuns } from '@/api/admin/runLog';
import VictimInventory from '@/components/features/Admin/victims/VictimInventory';
import RunLogList from '@/components/features/Admin/workloads/RunLogList';
import useRunLogs from '@/components/features/Admin/workloads/useRunLogs';
import useRunLogAccess from '@/components/features/Admin/workloads/useRunLogAccess';

const scope = {
  translationKey: 'admin.victims',
  loadVictims: getVictims,
  stopVictims,
  loadPods: getVictimPods,
  loadLogs: getVictimPodLogs,
  loadRunLogs: getAdminVictimRunLogs,
  runLogRoute: 'GET /admin/victims/:victimID/run-logs',
  fetchTraffic: (victim, params, signal) => getVictimTraffic(victim.id, params, signal),
  downloadTraffic: (victim) => downloadVictimTraffic(victim.id),
  search: {
    users: (name) => getUserList({ name, limit: 10, offset: 0 }),
    challenges: (name) => getChallengeList({ name, type: 'pods', limit: 10, offset: 0 }),
  },
};

export default function AdminVictims() {
  const { t } = useTranslation();
  const canReadLogs = useRunLogAccess('GET /admin/run-logs/victims');
  const { logs } = useRunLogs({
    fetchLogs: getAdminVictimRuns,
    reloadKey: 'victim-runs',
    enabled: canReadLogs,
  });

  return (
    <div className="space-y-6">
      <VictimInventory scope={scope} />
      {canReadLogs && (
        <RunLogList logs={logs} title={t('admin.runLogs.recent.title')} subtitle={t('admin.runLogs.recent.subtitle')} />
      )}
    </div>
  );
}
