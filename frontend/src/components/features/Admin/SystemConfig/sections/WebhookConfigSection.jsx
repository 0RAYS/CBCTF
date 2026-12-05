import { IconServer } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { ConfigSection } from '@/components/features/Admin/SystemConfig/fields/ConfigSection';
import { ConfigListField } from '@/components/features/Admin/SystemConfig/fields/ConfigListField.jsx';

export function WebhookConfigSection({ config, updateConfig }) {
  const { t } = useTranslation();

  return (
    <ConfigSection title={t('admin.system.sections.webhook')} icon={IconServer}>
      <ConfigListField
        label={t('admin.system.labels.webhookAllowedTargets')}
        items={config.webhook.allowed_targets || []}
        onAdd={() =>
          updateConfig((draft) => {
            draft.webhook.allowed_targets.push('');
          })
        }
        onUpdate={(index, value) =>
          updateConfig((draft) => {
            draft.webhook.allowed_targets[index] = value;
          })
        }
        onRemove={(index) =>
          updateConfig((draft) => {
            draft.webhook.allowed_targets.splice(index, 1);
          })
        }
      />
    </ConfigSection>
  );
}
