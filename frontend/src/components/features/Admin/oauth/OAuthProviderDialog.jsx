import { useEffect, useEffectEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createOAuthProvider, deleteOAuthProvider, updateOAuthProvider } from '@/api/admin/oauth';
import { getGroupList } from '@/api/admin/rbac';
import { toast } from '@/utils/toast';
import { Button, Modal, Select } from '@/components/common';
import Checkbox from '@/components/common/Checkbox';
import { buildOAuthPayload, oauthForm } from '@/components/features/Admin/oauth/payload';
import OAuthProtocolFields from '@/components/features/Admin/oauth/OAuthProtocolFields';
import OAuthClaimFields from '@/components/features/Admin/oauth/OAuthClaimFields';

export default function OAuthProviderDialog({ mode, provider, onClose, onSaved }) {
  const { t } = useTranslation();
  const [form, setForm] = useState(() => oauthForm(provider));
  const [groups, setGroups] = useState([]);
  const change = (key, value) => setForm((previous) => ({ ...previous, [key]: value }));
  const notifyFetchFailed = useEffectEvent((error) => {
    toast.danger({ description: error.message || t('admin.oauthProviders.toast.fetchFailed') });
  });

  useEffect(() => {
    if (mode === 'delete') return;
    let active = true;
    getGroupList({ limit: 100, offset: 0 })
      .then((response) => {
        if (active && response.code === 200) setGroups(response.data.groups);
      })
      .catch((error) => {
        if (active) notifyFetchFailed(error);
      });
    return () => {
      active = false;
    };
  }, [mode]);

  const submit = async () => {
    const action = mode === 'edit' ? 'update' : mode;
    try {
      const response =
        mode === 'delete'
          ? await deleteOAuthProvider(provider.id)
          : mode === 'create'
            ? await createOAuthProvider(buildOAuthPayload(form))
            : await updateOAuthProvider(provider.id, buildOAuthPayload(form));
      if (response.code === 200) {
        toast.success({ description: t(`admin.oauthProviders.toast.${action}Success`) });
        onSaved();
      }
    } catch (error) {
      toast.danger({ description: error.message || t(`admin.oauthProviders.toast.${action}Failed`) });
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={t(`admin.oauthProviders.modal.${mode}Title`)}
      size={mode === 'delete' ? 'sm' : 'lg'}
      footer={
        <>
          <Button size="sm" variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button size="sm" variant={mode === 'delete' ? 'danger' : 'primary'} onClick={submit}>
            {t(mode === 'edit' ? 'common.save' : mode === 'create' ? 'common.create' : 'common.delete')}
          </Button>
        </>
      }
    >
      {mode === 'delete' ? (
        <div className="text-center">
          <p className="text-neutral-300 mb-4">
            {t('admin.oauthProviders.modal.deletePrompt')}{' '}
            <span className="font-semibold text-red-400">{provider.provider}</span>?
          </p>
          <p className="text-neutral-400 text-sm">{t('common.modal.deleteWarning')}</p>
        </div>
      ) : (
        <div className="space-y-3">
          <OAuthProtocolFields form={form} change={change} mode={mode} />
          <OAuthClaimFields form={form} change={change} mode={mode} />
          <Select
            label={t('admin.oauthProviders.form.defaultGroupLabel')}
            value={form.default_group}
            onChange={(e) => change('default_group', Number(e.target.value))}
            options={[
              { value: 0, label: t('common.none') },
              ...groups.map((group) => ({ value: group.id, label: group.name })),
            ]}
          />
          <Checkbox
            checked={form.on}
            onChange={(e) => change('on', e.target.checked)}
            label={t('admin.oauthProviders.form.enable')}
          />
        </div>
      )}
    </Modal>
  );
}
