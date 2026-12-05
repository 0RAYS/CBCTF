import { useEffect, useEffectEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getAllEmailHistory, getEmailHistory } from '@/api/admin/email';
import { toast } from '@/utils/toast';
import AdminEmailHistory from '@/components/features/Admin/smtp/AdminEmailHistory';
import EmailHistoryDialog from '@/components/features/Admin/smtp/EmailHistoryDialog';

export default function EmailHistory({ target }) {
  const { t } = useTranslation();
  const [currentPage, setCurrentPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const pageSize = 20;
  // The rows carry the request they were loaded for, so a newer request reads as loading without a state update of its own.
  const request = `${target?.id}:${currentPage}`;
  const [result, setResult] = useState({ request: null, emails: [], count: 0 });
  const emails = result.emails;
  const totalCount = result.count;
  const loading = result.request !== request;
  const notifyFailed = useEffectEvent((error) =>
    toast.danger({ description: error.message || t('admin.smtp.toast.fetchHistoryFailed') })
  );

  useEffect(() => {
    let active = true;
    const params = { limit: pageSize, offset: (currentPage - 1) * pageSize };
    // A failed request ends the loading state and keeps the rows on screen.
    const settle = () => setResult((previous) => ({ ...previous, request }));
    const call = target?.id ? getEmailHistory(target.id, params) : getAllEmailHistory(params);
    call
      .then((response) => {
        if (!active) return;
        if (response.code !== 200) {
          settle();
          return;
        }
        setResult({ request, emails: response.data.emails, count: response.data.count });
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
      <AdminEmailHistory
        emailHistory={emails}
        totalCount={totalCount}
        currentPage={currentPage}
        pageSize={pageSize}
        loading={loading}
        onPageChange={setCurrentPage}
        onViewEmail={setSelected}
        onEmailClick={setSelected}
        smtpAddress={target?.address}
      />
      {selected && <EmailHistoryDialog email={selected} onClose={() => setSelected(null)} />}
    </>
  );
}
