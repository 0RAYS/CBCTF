import { useEffect, useState } from 'react';
import { toast } from '@/utils/toast';
import SystemConfig from '@/components/features/Admin/SystemConfig';
import Loading from '@/components/common/Loading';
import { getSystemConfig, getSystemStatus } from '@/api/admin/system';
import { useTranslation } from 'react-i18next';

function SystemSettings() {
  const [config, setConfig] = useState(null);
  const [build, setBuild] = useState(null);
  const { t } = useTranslation();

  const fetchConfig = async () => {
    try {
      const response = await getSystemConfig();
      if (response.code === 200) {
        setConfig(response.data);
      }
    } catch (error) {
      toast.danger({ description: error.message || t('admin.system.toast.fetchFailed') });
    }
  };

  const fetchBuild = async () => {
    try {
      const response = await getSystemStatus(true);
      if (response.code === 200) {
        setBuild({ version: response.data?.version, commit: response.data?.commit });
      }
    } catch {
      // The version line is optional, the settings stay usable without it.
    }
  };

  useEffect(() => {
    fetchConfig();
    fetchBuild();
  }, []);

  if (!config) {
    return <Loading />;
  }

  return (
    <div className="w-full mx-auto space-y-4">
      <div className="flex items-center gap-2 font-mono text-sm text-neutral-400">
        <span className="text-neutral-500">{t('admin.system.version.label')}</span>
        <span className="text-neutral-100">{build?.version || '-'}</span>
        {build?.commit && <span className="text-neutral-500">{build.commit.slice(0, 7)}</span>}
      </div>
      <SystemConfig config={config} onConfigUpdated={fetchConfig} />
    </div>
  );
}

export default SystemSettings;
