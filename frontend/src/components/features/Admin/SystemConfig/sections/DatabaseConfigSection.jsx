import { IconDatabase } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { ConfigSection } from '@/components/features/Admin/SystemConfig/fields/ConfigSection';
import { ConfigField } from '@/components/features/Admin/SystemConfig/fields/ConfigField';

export function DatabaseConfigSection({ config }) {
  const { t } = useTranslation();
  const postgres = config.database.postgres;

  return (
    <ConfigSection title={t('admin.system.sections.database')} icon={IconDatabase}>
      <ConfigField label={t('admin.system.labels.dbHost')} value={postgres.host} disabled />
      <ConfigField label={t('admin.system.labels.dbPort')} type="number" value={postgres.port} disabled />
      <ConfigField label={t('admin.system.labels.dbName')} value={postgres.db} disabled />
      <ConfigField label={t('admin.system.labels.dbUser')} value={postgres.user} disabled />
      <ConfigField label={t('admin.system.labels.dbPassword')} type="password" value={postgres.pwd} disabled />
      <ConfigField label={t('admin.system.labels.dbSSLMode')} value={postgres.sslmode ? 'true' : 'false'} disabled />
      <ConfigField label={t('admin.system.labels.dbIdle')} type="number" value={postgres.max_idle_conns} disabled />
      <ConfigField label={t('admin.system.labels.dbOpen')} type="number" value={postgres.max_open_conns} disabled />
      <ConfigField label={t('admin.system.labels.dbLogLevel')} value={config.database.log.level} disabled />
      <ConfigField
        label={t('admin.system.labels.dbSlowThreshold')}
        value={config.database.log.slow_threshold}
        disabled
      />
    </ConfigSection>
  );
}
