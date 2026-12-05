import { IconServer } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { ConfigSection } from '@/components/features/Admin/SystemConfig/fields/ConfigSection';
import { ConfigField } from '@/components/features/Admin/SystemConfig/fields/ConfigField';
import { ConfigListField } from '@/components/features/Admin/SystemConfig/fields/ConfigListField';

const sanitizeNumber = (value, fallbackValue = 0) => {
  if (value === '' || value === null || value === undefined) {
    return fallbackValue;
  }
  const numeric = Number(value);
  return Number.isNaN(numeric) ? fallbackValue : numeric;
};

export function GinConfigSection({ config, updateConfig }) {
  const { t } = useTranslation();

  return (
    <ConfigSection title={t('admin.system.sections.gin')} icon={IconServer}>
      <ConfigField label={t('admin.system.labels.ginHost')} value={config.gin.host} disabled />
      <ConfigField
        label={t('admin.system.labels.ginMode')}
        type="select"
        value={config.gin.mode}
        options={['debug', 'test', 'release']}
        onChange={(value) =>
          updateConfig((draft) => {
            draft.gin.mode = value;
          })
        }
      />
      <ConfigField label={t('admin.system.labels.ginPort')} type="number" value={config.gin.port} disabled />
      <ConfigField
        label={t('admin.system.labels.ginUploadPictureMiB')}
        type="number"
        value={config.gin.upload.picture_mib}
        onChange={(value) =>
          updateConfig((draft) => {
            draft.gin.upload.picture_mib = sanitizeNumber(value, config.gin.upload.picture_mib);
          })
        }
      />
      <ConfigField
        label={t('admin.system.labels.ginUploadChallengeMiB')}
        type="number"
        value={config.gin.upload.challenge_mib}
        onChange={(value) =>
          updateConfig((draft) => {
            draft.gin.upload.challenge_mib = sanitizeNumber(value, config.gin.upload.challenge_mib);
          })
        }
      />
      <ConfigField
        label={t('admin.system.labels.ginUploadWriteupMiB')}
        type="number"
        value={config.gin.upload.writeup_mib}
        onChange={(value) =>
          updateConfig((draft) => {
            draft.gin.upload.writeup_mib = sanitizeNumber(value, config.gin.upload.writeup_mib);
          })
        }
      />
      <ConfigListField
        label={t('admin.system.labels.ginTrustedProxies')}
        items={config.gin.trusted_proxies || []}
        onAdd={() =>
          updateConfig((draft) => {
            draft.gin.trusted_proxies.push('');
          })
        }
        onUpdate={(index, value) =>
          updateConfig((draft) => {
            draft.gin.trusted_proxies[index] = value;
          })
        }
        onRemove={(index) =>
          updateConfig((draft) => {
            draft.gin.trusted_proxies.splice(index, 1);
          })
        }
      />
      <ConfigListField
        label={t('admin.system.labels.ginAccessLogExcludePaths')}
        items={config.gin.access_log.exclude_paths || []}
        onAdd={() =>
          updateConfig((draft) => {
            draft.gin.access_log.exclude_paths.push('');
          })
        }
        onUpdate={(index, value) =>
          updateConfig((draft) => {
            draft.gin.access_log.exclude_paths[index] = value;
          })
        }
        onRemove={(index) =>
          updateConfig((draft) => {
            draft.gin.access_log.exclude_paths.splice(index, 1);
          })
        }
      />
      <ConfigListField
        label={t('admin.system.labels.ginAllowedOrigins')}
        items={config.gin.allowed_origins || []}
        onAdd={() =>
          updateConfig((draft) => {
            draft.gin.allowed_origins.push('');
          })
        }
        onUpdate={(index, value) =>
          updateConfig((draft) => {
            draft.gin.allowed_origins[index] = value;
          })
        }
        onRemove={(index) =>
          updateConfig((draft) => {
            draft.gin.allowed_origins.splice(index, 1);
          })
        }
      />
      <ConfigField
        label={t('admin.system.labels.ginJWTSecret')}
        type="password"
        value={config.gin.jwt.secret}
        placeholder={t('common.leaveBlankToKeep')}
        onChange={(value) =>
          updateConfig((draft) => {
            draft.gin.jwt.secret = value;
          })
        }
      />
      <ConfigListField
        label={t('admin.system.labels.metricsAllowIps')}
        items={config.gin.metrics.allow_ips || []}
        onAdd={() =>
          updateConfig((draft) => {
            draft.gin.metrics.allow_ips.push('');
          })
        }
        onUpdate={(index, value) =>
          updateConfig((draft) => {
            draft.gin.metrics.allow_ips[index] = value;
          })
        }
        onRemove={(index) =>
          updateConfig((draft) => {
            draft.gin.metrics.allow_ips.splice(index, 1);
          })
        }
      />
      <ConfigListField
        label={t('admin.system.labels.pprofAllowIps')}
        items={config.gin.pprof.allow_ips || []}
        onAdd={() =>
          updateConfig((draft) => {
            draft.gin.pprof.allow_ips.push('');
          })
        }
        onUpdate={(index, value) =>
          updateConfig((draft) => {
            draft.gin.pprof.allow_ips[index] = value;
          })
        }
        onRemove={(index) =>
          updateConfig((draft) => {
            draft.gin.pprof.allow_ips.splice(index, 1);
          })
        }
      />
    </ConfigSection>
  );
}
