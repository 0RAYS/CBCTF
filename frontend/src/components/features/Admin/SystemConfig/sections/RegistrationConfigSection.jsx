import { useEffect, useState } from 'react';
import { IconUserPlus } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { ConfigSection } from '@/components/features/Admin/SystemConfig/fields/ConfigSection';
import { ConfigField } from '@/components/features/Admin/SystemConfig/fields/ConfigField';
import { getGroupList } from '@/api/admin/rbac';
import { Select } from '@/components/common';

// The list endpoint caps a page at 100 groups, so the select has to walk the pages
// to offer every group and to show a stored one that is not on the first page.
const groupPageSize = 100;

export function RegistrationConfigSection({ config, updateConfig }) {
  const { t } = useTranslation();
  const [groups, setGroups] = useState([]);

  useEffect(() => {
    let cancelled = false;
    const loadGroups = async () => {
      const loaded = [];
      for (let offset = 0; ; offset += groupPageSize) {
        const res = await getGroupList({ limit: groupPageSize, offset });
        if (cancelled || res.code !== 200) {
          return;
        }
        loaded.push(...res.data.groups);
        if (loaded.length >= res.data.count || res.data.groups.length < groupPageSize) {
          break;
        }
      }
      setGroups(loaded);
    };
    loadGroups().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const groupOptions = [
    { value: '0', label: t('common.none') },
    ...groups.map((g) => ({ value: String(g.id), label: g.name })),
  ];

  return (
    <ConfigSection title={t('admin.system.sections.registration')} icon={IconUserPlus}>
      <ConfigField
        label={t('admin.system.labels.registrationEnabled')}
        type="boolean"
        value={config.registration.enabled}
        options={[
          { value: 'true', label: t('common.yes') },
          { value: 'false', label: t('common.no') },
        ]}
        onChange={(value) =>
          updateConfig((draft) => {
            draft.registration.enabled = value;
          })
        }
      />
      <div className="space-y-1">
        <span className="text-xs font-mono text-neutral-400">{t('admin.system.labels.registrationDefaultGroup')}</span>
        <Select
          size="sm"
          value={String(config.registration.default_group ?? 0)}
          onChange={(e) =>
            updateConfig((draft) => {
              draft.registration.default_group = Number(e.target.value);
            })
          }
          options={groupOptions}
        />
      </div>
    </ConfigSection>
  );
}
