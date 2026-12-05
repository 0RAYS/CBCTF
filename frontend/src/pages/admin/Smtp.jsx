import { useEffect, useEffectEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getSmtpList } from '@/api/admin/smtp';
import { Tabs } from '@/components/common';
import AdminSmtp from '@/components/features/Admin/smtp/AdminSmtp';
import SmtpDialog from '@/components/features/Admin/smtp/SmtpDialog';
import EmailHistory from '@/components/features/Admin/smtp/EmailHistory';
import SmtpTestDialog from '@/components/features/Admin/smtp/SmtpTestDialog';
import { toast } from '@/utils/toast';

export default function SmtpManagement() {
  const { t } = useTranslation();
  const [currentPage, setCurrentPage] = useState(1);
  const [activeTab, setActiveTab] = useState('smtp');
  const [historyTarget, setHistoryTarget] = useState(null);
  const [testTarget, setTestTarget] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [revision, setRevision] = useState(0);
  const pageSize = 20;
  // The result carries the request it belongs to, so a newer request reads as
  // loading without a state update of its own.
  const listRequest = `${currentPage}:${revision}`;
  const [result, setResult] = useState({ request: null, smtpConfigs: [], count: 0 });
  const smtpConfigs = result.smtpConfigs;
  const totalCount = result.count;
  const loading = result.request !== listRequest;
  const notifyFailed = useEffectEvent((error) =>
    toast.danger({ description: error.message || t('admin.smtp.toast.fetchListFailed') })
  );

  const refreshSmtpConfigs = () => setRevision((value) => value + 1);

  useEffect(() => {
    if (activeTab !== 'smtp') return;
    // A failed request ends the loading state and keeps the rows on screen.
    const settle = () => setResult((previous) => ({ ...previous, request: listRequest }));
    getSmtpList({ limit: pageSize, offset: (currentPage - 1) * pageSize })
      .then((response) => {
        if (response.code === 200) {
          setResult({ request: listRequest, smtpConfigs: response.data.smtps, count: response.data.count });
        } else {
          settle();
        }
      })
      .catch((error) => {
        notifyFailed(error);
        settle();
      });
  }, [currentPage, activeTab, revision, listRequest, pageSize]);

  const edit = (smtp) => setDialog({ mode: 'edit', smtp });
  const viewHistory = (smtp = null) => {
    setHistoryTarget(smtp);
    setActiveTab('history');
  };

  return (
    <>
      <Tabs
        value={activeTab}
        onChange={(next) => (next === 'smtp' ? setActiveTab(next) : viewHistory())}
        items={[
          { key: 'smtp', label: t('admin.smtp.tabs.config') },
          { key: 'history', label: t('admin.smtp.tabs.history') },
        ]}
      />
      {activeTab === 'smtp' ? (
        <AdminSmtp
          smtpConfigs={smtpConfigs}
          totalCount={totalCount}
          currentPage={currentPage}
          pageSize={pageSize}
          loading={loading}
          onPageChange={setCurrentPage}
          onCreateSmtp={() => setDialog({ mode: 'create' })}
          onEditSmtp={edit}
          onDeleteSmtp={(smtp) => setDialog({ mode: 'delete', smtp })}
          onSmtpClick={edit}
          onViewHistory={viewHistory}
          onTestSmtp={setTestTarget}
        />
      ) : (
        <EmailHistory key={historyTarget?.id ?? 'all'} target={historyTarget} />
      )}
      {dialog && (
        <SmtpDialog
          {...dialog}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            refreshSmtpConfigs();
          }}
        />
      )}
      {testTarget && (
        <SmtpTestDialog
          smtp={testTarget}
          onClose={() => setTestTarget(null)}
          onSent={() => {
            setTestTarget(null);
            refreshSmtpConfigs();
          }}
        />
      )}
    </>
  );
}
