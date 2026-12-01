import {
  getGeneratorLogs,
  getGenerators,
  getGeneratorStatus,
  startGenerators,
  stopGenerators,
} from '@/api/admin/generators';
import { useTranslation } from 'react-i18next';
import { getChallengeList } from '@/api/admin/challenge';
import { getAdminGeneratorRunLogs, getAdminGeneratorRuns } from '@/api/admin/runLog';
import GeneratorManagement from '@/components/features/Admin/generators/GeneratorManagement';
import RunLogList from '@/components/features/Admin/workloads/RunLogList';
import useRunLogs from '@/components/features/Admin/workloads/useRunLogs';
import useRunLogAccess from '@/components/features/Admin/workloads/useRunLogAccess';

const api = {
  list: getGenerators,
  challenges: getChallengeList,
  start: startGenerators,
  stop: stopGenerators,
  logs: getGeneratorLogs,
  status: getGeneratorStatus,
  runLogs: getAdminGeneratorRunLogs,
  runLogRoute: 'GET /admin/generators/:generatorID/run-logs',
};

export default function AdminGenerators() {
  const { t } = useTranslation();
  const canReadLogs = useRunLogAccess('GET /admin/run-logs/generators');
  const { logs } = useRunLogs({
    fetchLogs: getAdminGeneratorRuns,
    reloadKey: 'generator-runs',
    enabled: canReadLogs,
  });

  return (
    <div className="space-y-6">
      <GeneratorManagement api={api} />
      {canReadLogs && (
        <RunLogList logs={logs} title={t('admin.runLogs.recent.title')} subtitle={t('admin.runLogs.recent.subtitle')} />
      )}
    </div>
  );
}
