import { useRef } from 'react';
import { IconDatabase, IconUpload } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/common';
import { ConfigSection } from '@/components/features/Admin/SystemConfig/fields/ConfigSection';
import { ConfigField } from '@/components/features/Admin/SystemConfig/fields/ConfigField';

const sanitizeNumber = (value, fallbackValue = 0) => {
  if (value === '' || value === null || value === undefined) {
    return fallbackValue;
  }
  const numeric = Number(value);
  return Number.isNaN(numeric) ? fallbackValue : numeric;
};

export function BasicConfigSection({ config, updateConfig, onUploadGeoCityDB, isUploadingGeoCityDB }) {
  const { t } = useTranslation();
  const fileInputRef = useRef(null);

  const handleGeoCityDBFileChange = async (event) => {
    const file = event.target.files?.[0];
    if (file && onUploadGeoCityDB) {
      await onUploadGeoCityDB(file);
    }
    event.target.value = '';
  };

  return (
    <ConfigSection title={t('admin.system.sections.basic')} icon={IconDatabase}>
      <ConfigField
        label={t('admin.system.labels.publicUrl')}
        value={config.public_url}
        onChange={(value) =>
          updateConfig((draft) => {
            draft.public_url = value;
          })
        }
      />
      <ConfigField label={t('admin.system.labels.dataDir')} value={config.data_dir} disabled />
      <div className="space-y-2">
        <ConfigField label={t('admin.system.labels.geocity_db')} value={config.geocity_db} disabled />
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <input ref={fileInputRef} type="file" className="hidden" onChange={handleGeoCityDBFileChange} />
          <Button
            variant="outline"
            size="sm"
            icon={<IconUpload size={16} />}
            onClick={() => fileInputRef.current?.click()}
            loading={isUploadingGeoCityDB}
          >
            {t('admin.system.actions.uploadGeoCityDB')}
          </Button>
          <span className="text-xs text-neutral-500">{t('admin.system.hints.uploadGeoCityDB')}</span>
        </div>
      </div>
      <ConfigField
        label={t('admin.system.labels.workerLog')}
        type="select"
        value={config.asynq.log.level}
        options={['DEBUG', 'INFO', 'WARNING', 'ERROR']}
        onChange={(value) =>
          updateConfig((draft) => {
            draft.asynq.log.level = value;
          })
        }
      />
      <ConfigField
        label={t('admin.system.labels.victimConcurrency')}
        type="number"
        value={config.asynq.concurrency.victim}
        onChange={(value) =>
          updateConfig((draft) => {
            draft.asynq.concurrency.victim = sanitizeNumber(value, config.asynq.concurrency.victim);
          })
        }
      />
      <ConfigField
        label={t('admin.system.labels.trafficConcurrency')}
        type="number"
        value={config.asynq.concurrency.traffic}
        onChange={(value) =>
          updateConfig((draft) => {
            draft.asynq.concurrency.traffic = sanitizeNumber(value, config.asynq.concurrency.traffic);
          })
        }
      />
      <ConfigField
        label={t('admin.system.labels.generatorConcurrency')}
        type="number"
        value={config.asynq.concurrency.generator}
        onChange={(value) =>
          updateConfig((draft) => {
            draft.asynq.concurrency.generator = sanitizeNumber(value, config.asynq.concurrency.generator);
          })
        }
      />
      <ConfigField
        label={t('admin.system.labels.attachmentConcurrency')}
        type="number"
        value={config.asynq.concurrency.attachment}
        onChange={(value) =>
          updateConfig((draft) => {
            draft.asynq.concurrency.attachment = sanitizeNumber(value, config.asynq.concurrency.attachment);
          })
        }
      />
      <ConfigField
        label={t('admin.system.labels.emailConcurrency')}
        type="number"
        value={config.asynq.concurrency.email}
        onChange={(value) =>
          updateConfig((draft) => {
            draft.asynq.concurrency.email = sanitizeNumber(value, config.asynq.concurrency.email);
          })
        }
      />
      <ConfigField
        label={t('admin.system.labels.webhookConcurrency')}
        type="number"
        value={config.asynq.concurrency.webhook}
        onChange={(value) =>
          updateConfig((draft) => {
            draft.asynq.concurrency.webhook = sanitizeNumber(value, config.asynq.concurrency.webhook);
          })
        }
      />
      <ConfigField
        label={t('admin.system.labels.imageConcurrency')}
        type="number"
        value={config.asynq.concurrency.image}
        onChange={(value) =>
          updateConfig((draft) => {
            draft.asynq.concurrency.image = sanitizeNumber(value, config.asynq.concurrency.image);
          })
        }
      />
    </ConfigSection>
  );
}
