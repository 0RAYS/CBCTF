import { useEffect, useEffectEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getWebhookList } from '@/api/admin/webhook';
import { Tabs } from '@/components/common';
import AdminWebhook from '@/components/features/Admin/webhook/AdminWebhook';
import WebhookDialog from '@/components/features/Admin/webhook/WebhookDialog';
import WebhookHistory from '@/components/features/Admin/webhook/WebhookHistory';
import { toast } from '@/utils/toast';

export default function WebhookManagement() {
  const { t } = useTranslation();
  const [currentPage, setCurrentPage] = useState(1);
  const [activeTab, setActiveTab] = useState('webhook');
  const [historyTarget, setHistoryTarget] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [revision, setRevision] = useState(0);
  const pageSize = 20;
  // The result carries the request it belongs to, so a newer request reads as
  // loading without a state update of its own.
  const listRequest = `${currentPage}:${revision}`;
  const [result, setResult] = useState({ request: null, webhooks: [], count: 0 });
  const webhooks = result.webhooks;
  const totalCount = result.count;
  const loading = result.request !== listRequest;
  const notifyFailed = useEffectEvent((error) =>
    toast.danger({ description: error.message || t('admin.webhook.toast.fetchListFailed') })
  );

  const refreshWebhooks = () => setRevision((value) => value + 1);

  useEffect(() => {
    if (activeTab !== 'webhook') return;
    // A failed request ends the loading state and keeps the rows on screen.
    const settle = () => setResult((previous) => ({ ...previous, request: listRequest }));
    getWebhookList({ limit: pageSize, offset: (currentPage - 1) * pageSize })
      .then((response) => {
        if (response.code === 200) {
          setResult({ request: listRequest, webhooks: response.data.webhooks, count: response.data.count });
        } else {
          settle();
        }
      })
      .catch((error) => {
        notifyFailed(error);
        settle();
      });
  }, [currentPage, activeTab, revision, listRequest, pageSize]);

  const edit = (webhook) => setDialog({ mode: 'edit', webhook });
  const viewHistory = (webhook = null) => {
    setHistoryTarget(webhook);
    setActiveTab('history');
  };

  return (
    <>
      <Tabs
        value={activeTab}
        onChange={(next) => (next === 'webhook' ? setActiveTab(next) : viewHistory())}
        items={[
          { key: 'webhook', label: t('admin.webhook.tabs.webhook') },
          { key: 'history', label: t('admin.webhook.tabs.history') },
        ]}
      />
      {activeTab === 'webhook' ? (
        <AdminWebhook
          webhooks={webhooks}
          totalCount={totalCount}
          currentPage={currentPage}
          pageSize={pageSize}
          loading={loading}
          onPageChange={setCurrentPage}
          onCreateWebhook={() => setDialog({ mode: 'create' })}
          onEditWebhook={edit}
          onDeleteWebhook={(webhook) => setDialog({ mode: 'delete', webhook })}
          onViewHistory={viewHistory}
          onWebhookClick={edit}
        />
      ) : (
        <WebhookHistory key={historyTarget?.id ?? 'all'} target={historyTarget} />
      )}
      {dialog && (
        <WebhookDialog
          {...dialog}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            refreshWebhooks();
          }}
        />
      )}
    </>
  );
}
