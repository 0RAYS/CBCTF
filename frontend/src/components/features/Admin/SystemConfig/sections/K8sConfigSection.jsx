import { IconCloudComputing } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { ConfigSection } from '@/components/features/Admin/SystemConfig/fields/ConfigSection';
import { ConfigField } from '@/components/features/Admin/SystemConfig/fields/ConfigField';
import { FrpServerField } from '@/components/features/Admin/SystemConfig/fields/FrpServerField';
import { Input } from '@/components/common';

export function K8sConfigSection({ config, updateConfig }) {
  const { t } = useTranslation();

  return (
    <ConfigSection title={t('admin.system.sections.k8s')} icon={IconCloudComputing}>
      <ConfigField
        label={t('admin.system.labels.k8sNamespace')}
        value={config.k8s.namespace}
        onChange={(value) =>
          updateConfig((draft) => {
            draft.k8s.namespace = value;
          })
        }
      />
      <ConfigField
        label={t('admin.system.labels.k8sCapture')}
        value={config.k8s.capture.image}
        description={t('admin.system.hints.k8sCapture')}
        onChange={(value) =>
          updateConfig((draft) => {
            draft.k8s.capture.image = value;
          })
        }
      />
      <ConfigField
        label={t('admin.system.labels.k8sCaptureEnabled')}
        type="boolean"
        value={config.k8s.capture.enabled}
        options={[
          { value: 'true', label: t('common.yes') },
          { value: 'false', label: t('common.no') },
        ]}
        description={t('admin.system.hints.k8sCaptureEnabled')}
        onChange={(value) =>
          updateConfig((draft) => {
            draft.k8s.capture.enabled = value;
          })
        }
      />
      <ConfigField
        label={t('admin.system.labels.k8sGeneratorImage')}
        value={config.k8s.generator.image}
        description={t('admin.system.hints.k8sGeneratorImage')}
        onChange={(value) =>
          updateConfig((draft) => {
            draft.k8s.generator.image = value;
          })
        }
      />
      <ConfigField
        label={t('admin.system.labels.k8sGeneratorPoolSize')}
        type="number"
        min={0}
        step={1}
        value={config.k8s.generator.pool_size}
        description={t('admin.system.hints.k8sGeneratorPoolSize')}
        onChange={(value) =>
          updateConfig((draft) => {
            draft.k8s.generator.pool_size = Number(value);
          })
        }
      />
      <div className="border-b border-neutral-300/20" />

      <ConfigField
        label={t('admin.system.labels.k8sVictimTimeoutPod')}
        type="number"
        min={1}
        step={1}
        value={config.k8s.victim.timeout.pod}
        description={t('admin.system.hints.k8sVictimTimeoutPod')}
        onChange={(value) =>
          updateConfig((draft) => {
            draft.k8s.victim.timeout.pod = Number(value);
          })
        }
      />
      <ConfigField
        label={t('admin.system.labels.k8sVictimTimeoutVPC')}
        type="number"
        min={1}
        step={1}
        value={config.k8s.victim.timeout.vpc}
        description={t('admin.system.hints.k8sVictimTimeoutVPC')}
        onChange={(value) =>
          updateConfig((draft) => {
            draft.k8s.victim.timeout.vpc = Number(value);
          })
        }
      />
      <div className="border-b border-neutral-300/20" />

      <div className="space-y-2">
        <ConfigField
          label={t('admin.system.labels.frpEnabled')}
          type="boolean"
          value={config.k8s.frp.enabled}
          options={[
            { value: 'true', label: t('common.yes') },
            { value: 'false', label: t('common.no') },
          ]}
          onChange={(value) =>
            updateConfig((draft) => {
              draft.k8s.frp.enabled = value;
            })
          }
        />
        <span className="text-xs font-mono text-neutral-400">{t('admin.system.labels.frpcImage')}</span>
        <Input
          size="sm"
          value={config.k8s.frp.frpc_image}
          onChange={(event) =>
            updateConfig((draft) => {
              draft.k8s.frp.frpc_image = event.target.value;
            })
          }
          placeholder={t('admin.system.k8s.frp')}
        />
        <span className="text-xs font-mono text-neutral-400">{t('admin.system.labels.nginxImage')}</span>
        <Input
          size="sm"
          value={config.k8s.frp.nginx_image}
          onChange={(event) =>
            updateConfig((draft) => {
              draft.k8s.frp.nginx_image = event.target.value;
            })
          }
          placeholder={t('admin.system.k8s.nginx')}
        />
        <FrpServerField frpsList={config.k8s.frp.frps || []} updateConfig={updateConfig} />

        <div className="space-y-1 pt-2">
          <div className="text-xs font-mono text-neutral-400 bg-neutral-800/50 px-2 py-0.5 rounded">
            <span className="text-neutral-400">{t('admin.system.k8s.frp')}:</span> {config.k8s.frp.frpc_image}
          </div>
          <div className="text-xs font-mono text-neutral-400 bg-neutral-800/50 px-2 py-0.5 rounded">
            <span className="text-neutral-400">{t('admin.system.k8s.nginx')}:</span> {config.k8s.frp.nginx_image}
          </div>
          <div className="text-xs font-mono text-neutral-400 bg-neutral-800/50 px-2 py-0.5 rounded">
            <span className="text-neutral-400">{t('admin.system.k8s.enabled')}:</span>{' '}
            {config.k8s.frp.enabled ? t('common.yes') : t('common.no')}
          </div>
          {(config.k8s.frp.frps || []).map((frps, index) => (
            <div key={index} className="text-xs font-mono text-neutral-400 bg-neutral-800/50 px-2 py-0.5 rounded ml-2">
              <div>
                {t('admin.system.labels.frps')}: {frps.host}
              </div>
              <div>
                {t('admin.system.k8s.port')}: {frps.port}
              </div>
              {frps.token && (
                <div>
                  {t('admin.system.k8s.token')}: {frps.token}
                </div>
              )}
              {frps.allowed && (
                <div>
                  {t('admin.system.k8s.allowedPorts')}:{' '}
                  {frps.allowed
                    .map((port) => {
                      if (!port) {
                        return '';
                      }
                      const exclude =
                        Array.isArray(port.exclude) && port.exclude.length > 0
                          ? ` ${t('admin.system.k8s.excludePortsInline', { ports: port.exclude.join(', ') })}`
                          : '';
                      return `${port.from}-${port.to}${exclude}`;
                    })
                    .filter(Boolean)
                    .join(', ')}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </ConfigSection>
  );
}
