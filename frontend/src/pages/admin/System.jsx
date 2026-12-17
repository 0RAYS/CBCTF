import { useEffect, useEffectEvent, useState } from 'react';
import { toast } from '@/utils/toast';
import SystemConfig from '@/components/features/Admin/SystemConfig';
import Loading from '@/components/common/Loading';
import { getSystemConfig } from '@/api/admin/system';
import { useRequestScope } from '@/hooks';
import { useTranslation } from 'react-i18next';

function SystemSettings() {
  const [config, setConfig] = useState(null);
  const [revision, setRevision] = useState(0);
  const { t } = useTranslation();
  const { begin, isCurrent } = useRequestScope();
  const notifyFailed = useEffectEvent((error) =>
    toast.danger({ description: error.message || t('admin.system.toast.fetchFailed') })
  );

  useEffect(() => {
    const request = begin();
    getSystemConfig()
      .then((response) => {
        if (!isCurrent(request)) return;
        if (response.code === 200) {
          setConfig(response.data);
        } else {
          notifyFailed({ message: response.msg });
        }
      })
      .catch((error) => {
        if (isCurrent(request)) notifyFailed(error);
      });
  }, [revision, begin, isCurrent]);

  if (!config) {
    return <Loading />;
  }

  return (
    <div className="w-full mx-auto space-y-4">
      <SystemConfig config={config} onConfigUpdated={() => setRevision((value) => value + 1)} />
    </div>
  );
}

export default SystemSettings;
