import { useEffect, useEffectEvent, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  getRouteRateLimits,
  resetGlobalRouteRateLimit,
  resetRouteRateLimit,
  updateGlobalRouteRateLimit,
  updateRouteRateLimit,
} from '@/api/admin/route';
import AdminRouteLimits from '@/components/features/Admin/routes/AdminRouteLimits';
import RouteLimitDialog from '@/components/features/Admin/routes/RouteLimitDialog';
import { useRequestScope } from '@/hooks';
import { toast } from '@/utils/toast';

const PAGE_SIZE = 20;

export default function RoutesManagement() {
  const { t } = useTranslation();
  const [keyword, setKeyword] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [dialog, setDialog] = useState(null);
  const [revision, setRevision] = useState(0);
  const { begin, isCurrent } = useRequestScope();
  // The result carries the request it belongs to, so a newer request reads as
  // loading without a state update of its own.
  const listRequest = `${revision}`;
  const [result, setResult] = useState({ request: null, global: null, rateLimits: [] });
  const globalLimit = result.global;
  const rateLimits = result.rateLimits;
  const loading = result.request !== listRequest;
  const notifyFailed = useEffectEvent((error) =>
    toast.danger({ description: error.message || t('admin.routes.toast.fetchFailed') })
  );

  const refreshRateLimits = () => setRevision((value) => value + 1);

  useEffect(() => {
    const request = begin();
    // A failed request ends the loading state and keeps the rows on screen.
    const settle = () => setResult((previous) => ({ ...previous, request: listRequest }));
    getRouteRateLimits()
      .then((response) => {
        if (!isCurrent(request)) return;
        if (response.code === 200) {
          setResult({
            request: listRequest,
            global: response.data.global,
            rateLimits: response.data.route_rate_limits || [],
          });
        } else {
          settle();
        }
      })
      .catch((error) => {
        if (!isCurrent(request)) return;
        notifyFailed(error);
        settle();
      });
  }, [revision, listRequest, begin, isCurrent]);

  const filtered = useMemo(() => {
    const query = keyword.trim().toLowerCase();
    if (!query) return rateLimits;
    return rateLimits.filter(
      (rateLimit) => rateLimit.method.toLowerCase().includes(query) || rateLimit.path.toLowerCase().includes(query)
    );
  }, [rateLimits, keyword]);

  const handleKeywordChange = (value) => {
    setKeyword(value);
    setCurrentPage(1);
  };

  const handleSubmit = async (form) => {
    const target = dialog.rateLimit;
    try {
      const response =
        dialog.mode === 'global'
          ? await updateGlobalRouteRateLimit({
              limit: form.limit,
              window: form.window,
              exempt_ips: form.exempt_ips,
            })
          : await updateRouteRateLimit({
              method: target.method,
              path: target.path,
              limit: form.limit,
              window: form.window,
              subject: form.subject,
            });
      if (response.code === 200) {
        toast.success({ description: t('admin.routes.toast.updateSuccess') });
        setDialog(null);
        refreshRateLimits();
      }
    } catch (error) {
      toast.danger({ description: error.message || t('admin.routes.toast.updateFailed') });
    }
  };

  const resetLimit = async (rateLimit) => {
    try {
      const response = await resetRouteRateLimit({ method: rateLimit.method, path: rateLimit.path });
      if (response.code === 200) {
        toast.success({ description: t('admin.routes.toast.resetSuccess') });
        setDialog(null);
        refreshRateLimits();
      }
    } catch (error) {
      toast.danger({ description: error.message || t('admin.routes.toast.resetFailed') });
    }
  };

  const resetGlobal = async () => {
    try {
      const response = await resetGlobalRouteRateLimit();
      if (response.code === 200) {
        toast.success({ description: t('admin.routes.toast.resetSuccess') });
        setDialog(null);
        refreshRateLimits();
      }
    } catch (error) {
      toast.danger({ description: error.message || t('admin.routes.toast.resetFailed') });
    }
  };

  return (
    <>
      <AdminRouteLimits
        globalLimit={globalLimit}
        rateLimits={filtered}
        totalCount={filtered.length}
        currentPage={currentPage}
        pageSize={PAGE_SIZE}
        onPageChange={setCurrentPage}
        keyword={keyword}
        onKeywordChange={handleKeywordChange}
        loading={loading}
        onEditRoute={(rateLimit) => setDialog({ mode: 'route', rateLimit })}
        onResetRoute={resetLimit}
        onEditGlobal={() => globalLimit && setDialog({ mode: 'global', rateLimit: globalLimit })}
      />

      {dialog && (
        <RouteLimitDialog
          mode={dialog.mode}
          rateLimit={dialog.rateLimit}
          onClose={() => setDialog(null)}
          onSubmit={handleSubmit}
          onReset={dialog.mode === 'global' ? resetGlobal : () => resetLimit(dialog.rateLimit)}
        />
      )}
    </>
  );
}
