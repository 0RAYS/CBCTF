import { useEffect, useEffectEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getOAuthProviderList } from '@/api/admin/oauth';
import AdminOAuthProviders from '@/components/features/Admin/oauth/AdminOAuthProviders';
import OAuthProviderDialog from '@/components/features/Admin/oauth/OAuthProviderDialog';
import useProviderPicture from '@/components/features/Admin/oauth/useProviderPicture';
import { useRequestScope } from '@/hooks';
import { toast } from '@/utils/toast';

export default function OAuthProvidersManagement() {
  const { t } = useTranslation();
  const [currentPage, setCurrentPage] = useState(1);
  const [dialog, setDialog] = useState(null);
  const [revision, setRevision] = useState(0);
  const pageSize = 20;
  const { begin, isCurrent } = useRequestScope();
  // The result carries the request it belongs to, so a newer request reads as
  // loading without a state update of its own.
  const listRequest = `${currentPage}:${revision}`;
  const [result, setResult] = useState({ request: null, providers: [], count: 0 });
  const providers = result.providers;
  const totalCount = result.count;
  const loading = result.request !== listRequest;
  const notifyFailed = useEffectEvent((error) =>
    toast.danger({ description: error.message || t('admin.oauthProviders.toast.fetchFailed') })
  );

  const refreshProviders = () => setRevision((value) => value + 1);

  useEffect(() => {
    const request = begin();
    // A failed request ends the loading state and keeps the rows on screen.
    const settle = () => setResult((previous) => ({ ...previous, request: listRequest }));
    getOAuthProviderList({ limit: pageSize, offset: (currentPage - 1) * pageSize })
      .then((response) => {
        if (!isCurrent(request)) return;
        if (response.code === 200) {
          setResult({ request: listRequest, providers: response.data.providers, count: response.data.count });
        } else {
          settle();
        }
      })
      .catch((error) => {
        if (!isCurrent(request)) return;
        notifyFailed(error);
        settle();
      });
  }, [currentPage, revision, listRequest, pageSize, begin, isCurrent]);
  const { inputRef, open: uploadPicture, onChange: handlePictureChange } = useProviderPicture(refreshProviders);
  const edit = (provider) => setDialog({ mode: 'edit', provider });

  return (
    <>
      <AdminOAuthProviders
        providers={providers}
        totalCount={totalCount}
        currentPage={currentPage}
        pageSize={pageSize}
        loading={loading}
        onPageChange={setCurrentPage}
        onCreateProvider={() => setDialog({ mode: 'create' })}
        onEditProvider={edit}
        onDeleteProvider={(provider) => setDialog({ mode: 'delete', provider })}
        onProviderClick={edit}
        onPictureUpload={uploadPicture}
      />
      {dialog && (
        <OAuthProviderDialog
          {...dialog}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            refreshProviders();
          }}
        />
      )}
      <input
        type="file"
        ref={inputRef}
        className="hidden"
        accept="image/png,image/jpeg,image/jpg,image/gif"
        onChange={handlePictureChange}
      />
    </>
  );
}
