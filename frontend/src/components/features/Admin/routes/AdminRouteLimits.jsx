import { IconEdit, IconRotateClockwise, IconSearch } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { Button, Card, Input, List, Pagination } from '@/components/common';

// 频率限制的时间窗以秒保存, 展示时换成人类看得懂的单位。
function formatWindow(seconds) {
  const value = Number(seconds) || 0;
  if (value >= 3600 && value % 3600 === 0) return `${value / 3600}h`;
  if (value >= 60 && value % 60 === 0) return `${value / 60}m`;
  return `${value}s`;
}

export default function AdminRouteLimits({
  globalLimit,
  rateLimits,
  totalCount,
  currentPage,
  pageSize,
  onPageChange,
  keyword,
  onKeywordChange,
  loading,
  onEditRoute,
  onResetRoute,
  onEditGlobal,
}) {
  const { t } = useTranslation();
  const start = (currentPage - 1) * pageSize;
  const rows = rateLimits.slice(start, start + pageSize);
  const exemptIps = globalLimit?.exempt_ips || [];
  const subjectLabels = {
    auto: t('admin.routes.subject.auto'),
    ip: t('admin.routes.subject.ip'),
  };

  const columns = [
    { key: 'method', label: t('admin.routes.columns.method'), width: '9%' },
    { key: 'path', label: t('admin.routes.columns.path'), width: '33%' },
    { key: 'limit', label: t('admin.routes.columns.limit'), width: '13%' },
    { key: 'window', label: t('admin.routes.columns.window'), width: '13%' },
    { key: 'subject', label: t('admin.routes.columns.subject'), width: '16%' },
    { key: 'source', label: t('admin.routes.columns.source'), width: '16%' },
  ];

  const renderCell = (rateLimit, column) => {
    switch (column.key) {
      case 'method':
        return <span className="font-mono text-neutral-300">{rateLimit.method}</span>;
      case 'path':
        return <span className="font-mono text-neutral-50 break-all">{rateLimit.path}</span>;
      case 'limit':
        return (
          <span className="text-neutral-50 font-mono">
            {rateLimit.limit > 0 ? rateLimit.limit : t('admin.routes.unlimited')}
          </span>
        );
      case 'window':
        return <span className="text-neutral-300 font-mono">{formatWindow(rateLimit.window)}</span>;
      case 'subject':
        return (
          <span className="text-neutral-300 text-sm">{subjectLabels[rateLimit.subject] || rateLimit.subject}</span>
        );
      case 'source':
        return (
          <span className={`text-sm ${rateLimit.customized ? 'text-geek-400' : 'text-neutral-400'}`}>
            {rateLimit.customized ? t('admin.routes.source.customized') : t('admin.routes.source.default')}
          </span>
        );
      default:
        return rateLimit[column.key];
    }
  };

  return (
    <div className="w-full mx-auto">
      <Card className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-neutral-50 font-medium">{t('admin.routes.global.title')}</h2>
            <p className="text-neutral-400 text-sm mt-1">{t('admin.routes.global.hint')}</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <span className="text-neutral-400 text-xs block">{t('admin.routes.global.value')}</span>
              <span className="text-neutral-50 font-mono">
                {globalLimit
                  ? `${globalLimit.limit > 0 ? globalLimit.limit : t('admin.routes.unlimited')} / ${formatWindow(globalLimit.window)}`
                  : '-'}
              </span>
              {exemptIps.length > 0 && (
                <>
                  <span className="text-neutral-400 text-xs block mt-2">{t('admin.routes.global.exemptIps')}</span>
                  <span className="text-neutral-300 font-mono text-xs break-all">{exemptIps.join(', ')}</span>
                </>
              )}
            </div>
            <Button variant="outline" size="sm" icon={<IconEdit size={18} />} onClick={onEditGlobal}>
              {t('common.edit')}
            </Button>
          </div>
        </div>
      </Card>

      <div className="mb-4">
        <Input
          type="text"
          value={keyword}
          onChange={(event) => onKeywordChange(event.target.value)}
          placeholder={t('admin.routes.searchPlaceholder')}
          icon={<IconSearch size={18} />}
          fullWidth
        />
      </div>

      <List
        minWidth={1100}
        data={rows}
        columns={columns}
        renderCell={renderCell}
        onRowClick={onEditRoute}
        getRowActions={(rateLimit) => [
          {
            key: 'edit',
            label: t('common.edit'),
            icon: <IconEdit size={18} />,
            onClick: () => onEditRoute(rateLimit),
          },
          {
            key: 'reset',
            label: t('common.reset'),
            icon: <IconRotateClockwise size={18} />,
            disabled: !rateLimit.customized,
            onClick: () => onResetRoute(rateLimit),
          },
        ]}
        loading={loading}
        empty={rows.length === 0}
        emptyContent={t('admin.routes.empty')}
      />

      {totalCount > pageSize && (
        <div className="mt-6">
          <Pagination
            current={currentPage}
            total={Math.ceil(totalCount / pageSize)}
            onChange={onPageChange}
            showTotal
            totalItems={totalCount}
            showJumpTo
          />
        </div>
      )}
    </div>
  );
}
