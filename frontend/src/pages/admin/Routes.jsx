import { useEffect, useMemo, useState } from 'react';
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
  const [rateLimits, setRateLimits] = useState([]);
  const [globalLimit, setGlobalLimit] = useState(null);
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [dialog, setDialog] = useState(null);
  const scope = useRequestScope();

  const fetchRateLimits = async () => {
    const request = scope.begin();
    setLoading(true);
    try {
      const response = await getRouteRateLimits();
      if (!scope.isCurrent(request)) return;
      if (response.code === 200) {
        setGlobalLimit(response.data.global);
        setRateLimits(response.data.route_rate_limits || []);
      }
    } catch (error) {
      if (!scope.isCurrent(request)) return;
      toast.danger({ description: error.message || t('admin.routes.toast.fetchFailed') });
    } finally {
      if (scope.isCurrent(request)) setLoading(false);
    }
  };

  useEffect(() => {
    fetchRateLimits();
  }, []);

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
        fetchRateLimits();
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
        fetchRateLimits();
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
        fetchRateLimits();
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
