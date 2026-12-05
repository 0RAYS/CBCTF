import { IconServer } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { ConfigSection } from '@/components/features/Admin/SystemConfig/fields/ConfigSection';
import { ConfigField } from '@/components/features/Admin/SystemConfig/fields/ConfigField';

export function ValkeyConfigSection({ config }) {
  const { t } = useTranslation();

  return (
    <ConfigSection title={t('admin.system.sections.valkey')} icon={IconServer}>
      <ConfigField label={t('admin.system.labels.valkeyHost')} value={config.valkey.host} disabled />
      <ConfigField label={t('admin.system.labels.valkeyPort')} type="number" value={config.valkey.port} disabled />
      <ConfigField label={t('admin.system.labels.valkeyPassword')} type="password" value={config.valkey.pwd} disabled />
    </ConfigSection>
  );
}
