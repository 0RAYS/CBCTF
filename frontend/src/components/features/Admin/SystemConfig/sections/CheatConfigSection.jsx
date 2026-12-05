import { IconServer } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { ConfigSection } from '@/components/features/Admin/SystemConfig/fields/ConfigSection';
import { ConfigListField } from '@/components/features/Admin/SystemConfig/fields/ConfigListField';

export function CheatConfigSection({ config, updateConfig }) {
  const { t } = useTranslation();

  return (
    <ConfigSection title={t('admin.system.sections.cheat')} icon={IconServer}>
      <ConfigListField
        label={t('admin.system.labels.cheatIpExclude')}
        items={config.cheat.ip_exclude || []}
        onAdd={() =>
          updateConfig((draft) => {
            draft.cheat.ip_exclude.push('');
          })
        }
        onUpdate={(index, value) =>
          updateConfig((draft) => {
            draft.cheat.ip_exclude[index] = value;
          })
        }
        onRemove={(index) =>
          updateConfig((draft) => {
            draft.cheat.ip_exclude.splice(index, 1);
          })
        }
      />
    </ConfigSection>
  );
}
