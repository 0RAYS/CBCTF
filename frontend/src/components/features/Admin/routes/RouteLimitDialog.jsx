import { useState } from 'react';
import { IconAlertTriangle } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { Button, Input, Modal, Select } from '@/components/common';
import { ConfigListField } from '@/components/features/Admin/SystemConfig/fields/ConfigListField';

export default function RouteLimitDialog({ mode, rateLimit, onClose, onSubmit, onReset }) {
  const { t } = useTranslation();
  const [form, setForm] = useState({
    limit: String(rateLimit.limit ?? 0),
    window: String(rateLimit.window ?? 0),
    subject: rateLimit.subject || 'auto',
    exempt_ips: rateLimit.exempt_ips || [],
  });
  const change = (key, value) => setForm((previous) => ({ ...previous, [key]: value }));

  const submit = () => {
    onSubmit({
      limit: Math.max(0, Number(form.limit) || 0),
      window: Math.max(0, Number(form.window) || 0),
      subject: form.subject,
      exempt_ips: form.exempt_ips.map((entry) => entry.trim()).filter(Boolean),
    });
  };

  const limited = mode === 'global' || Number(rateLimit.default_limit) > 0;

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={mode === 'global' ? t('admin.routes.modal.globalTitle') : t('admin.routes.modal.editTitle')}
      size="lg"
      footer={
        <div className="flex items-center justify-between gap-2">
          <Button variant="ghost" onClick={onReset} disabled={!rateLimit.customized}>
            {t('admin.routes.actions.resetToDefault')}
          </Button>
          <div className="flex items-center gap-2">
            <Button variant="ghost" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" onClick={submit}>
              {t('common.save')}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {limited && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-amber-400/30 bg-amber-400/10 p-3"
          >
            <IconAlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-400" />
            <p className="text-sm text-amber-200">{t('admin.routes.form.warning')}</p>
          </div>
        )}

        {mode === 'global' ? (
          <p className="text-sm text-neutral-400">{t('admin.routes.global.hint')}</p>
        ) : (
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-neutral-300 text-sm font-medium mb-2">
                {t('admin.routes.columns.method')}
              </label>
              <Input type="text" value={rateLimit.method} fullWidth disabled />
            </div>
            <div>
              <label className="block text-neutral-300 text-sm font-medium mb-2">
                {t('admin.routes.columns.path')}
              </label>
              <Input type="text" value={rateLimit.path} fullWidth disabled />
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-neutral-300 text-sm font-medium mb-2">
              {t('admin.routes.form.limitLabel')}
            </label>
            <Input
              type="number"
              min="0"
              value={form.limit}
              onChange={(event) => change('limit', event.target.value)}
              fullWidth
            />
            <p className="text-sm text-neutral-400 mt-2">{t('admin.routes.form.limitHint')}</p>
          </div>
          <div>
            <label className="block text-neutral-300 text-sm font-medium mb-2">
              {t('admin.routes.form.windowLabel')}
            </label>
            <Input
              type="number"
              min="0"
              value={form.window}
              onChange={(event) => change('window', event.target.value)}
              fullWidth
            />
            <p className="text-sm text-neutral-400 mt-2">{t('admin.routes.form.windowHint')}</p>
          </div>
        </div>

        {mode === 'global' ? null : (
          <div>
            <label className="block text-neutral-300 text-sm font-medium mb-2">
              {t('admin.routes.form.subjectLabel')}
            </label>
            <Select
              value={form.subject}
              onChange={(event) => change('subject', event.target.value)}
              options={[
                { value: 'auto', label: t('admin.routes.subject.auto') },
                { value: 'ip', label: t('admin.routes.subject.ip') },
              ]}
            />
            <p className="text-sm text-neutral-400 mt-2">{t('admin.routes.form.subjectHint')}</p>
          </div>
        )}

        {mode === 'global' ? (
          <div className="space-y-2">
            <ConfigListField
              label={t('admin.routes.form.exemptIpsLabel')}
              items={form.exempt_ips}
              onAdd={() => change('exempt_ips', [...form.exempt_ips, ''])}
              onUpdate={(index, value) =>
                change(
                  'exempt_ips',
                  form.exempt_ips.map((entry, position) => (position === index ? value : entry))
                )
              }
              onRemove={(index) =>
                change(
                  'exempt_ips',
                  form.exempt_ips.filter((_, position) => position !== index)
                )
              }
            />
            <p className="text-sm text-neutral-400">{t('admin.routes.form.exemptIpsHint')}</p>
          </div>
        ) : null}

        <p className="text-sm text-neutral-400">{t('admin.routes.modal.hint')}</p>
      </div>
    </Modal>
  );
}
