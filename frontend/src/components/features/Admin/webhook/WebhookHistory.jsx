import { useEffect, useEffectEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getAllWebhookHistory, getWebhookHistory } from '@/api/admin/webhook';
import { toast } from '@/utils/toast';
import AdminWebhookHistory from '@/components/features/Admin/webhook/AdminWebhookHistory';
import WebhookHistoryDialog from '@/components/features/Admin/webhook/WebhookHistoryDialog';

export default function WebhookHistory({ target }) {
  const { t } = useTranslation();
  const [currentPage, setCurrentPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const pageSize = 20;
  // The rows carry the request they were loaded for, so a newer request reads as loading without a state update of its own.
  const request = `${target?.id}:${currentPage}`;
  const [result, setResult] = useState({ request: null, histories: [], count: 0 });
  const histories = result.histories;
  const totalCount = result.count;
  const loading = result.request !== request;
  const notifyFailed = useEffectEvent((error) =>
    toast.danger({ description: error.message || t('admin.webhook.toast.fetchHistoryFailed') })
  );

  useEffect(() => {
    let active = true;
    const params = { limit: pageSize, offset: (currentPage - 1) * pageSize };
    // A failed request ends the loading state and keeps the rows on screen.
    const settle = () => setResult((previous) => ({ ...previous, request }));
    const call = target?.id ? getWebhookHistory(target.id, params) : getAllWebhookHistory(params);
    call
      .then((response) => {
        if (!active) return;
        if (response.code !== 200) {
          settle();
          return;
        }
        setResult({ request, histories: response.data.histories, count: response.data.count });
      })
      .catch((error) => {
        if (!active) return;
        settle();
        notifyFailed(error);
      });
    return () => {
      active = false;
    };
  }, [currentPage, target?.id, request]);

  return (
    <>
      <AdminWebhookHistory
        webhookHistory={histories}
        totalCount={totalCount}
        currentPage={currentPage}
        pageSize={pageSize}
        loading={loading}
        onPageChange={setCurrentPage}
        onViewDetail={setSelected}
        onHistoryClick={setSelected}
        webhookName={target?.name}
      />
      {selected && <WebhookHistoryDialog history={selected} onClose={() => setSelected(null)} />}
    </>
  );
}
