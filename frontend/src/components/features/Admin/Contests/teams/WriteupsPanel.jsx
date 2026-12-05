import { useTranslation } from 'react-i18next';
import { IconDownload } from '@tabler/icons-react';
import { Button, Card, List, Pagination, Spinner } from '@/components/common';
import { TEAM_DETAIL_PAGE_SIZE } from '@/components/features/Admin/Contests/teams/teamDetailData.js';
import { formatBytes } from '@/utils/format';

export default function WriteupsPanel({
  writeups = [],
  count = 0,
  page = 1,
  loading,
  onPageChange,
  onUserClick,
  onDownload,
}) {
  const { t, i18n } = useTranslation();
  const columns = [
    ['date', 'submittedAt'],
    ['filename', 'filename'],
    ['size', 'size'],
    ['hash', 'hash'],
    ['user_id', 'uploader'],
  ].map(([key, label]) => ({
    key,
    label: t(`admin.contests.teamDetail.writeups.columns.${label}`),
  }));
  const renderCell = (writeup, { key }) => {
    if (key === 'date') return new Date(writeup.date).toLocaleString(i18n.language);
    if (key === 'size') return formatBytes(writeup.size);
    if (key === 'hash')
      return (
        <span className="block max-w-xs truncate" title={writeup.hash}>
          {writeup.hash}
        </span>
      );
    if (key === 'user_id' && onUserClick)
      return (
        <Button variant="ghost" size="sm" onClick={() => onUserClick(writeup.user_id)}>
          {writeup.user_id}
        </Button>
      );
    return writeup[key] ?? '-';
  };
  return (
    <section>
      <h2 className="text-lg font-mono text-neutral-50 mb-4">{t('admin.contests.teamDetail.tabs.writeups')}</h2>
      {loading ? (
        <Card className="flex justify-center p-8">
          <Spinner />
        </Card>
      ) : (
        <List
          minWidth={800}
          columns={columns}
          data={writeups}
          renderCell={renderCell}
          actionsColumn={{ label: t('admin.contests.teamDetail.writeups.columns.actions'), width: 88 }}
          getRowActions={(writeup) => [
            {
              key: 'download',
              inline: true,
              label: t('admin.contests.teamDetail.writeups.actions.download'),
              icon: <IconDownload size={18} />,
              onClick: () => onDownload(writeup),
            },
          ]}
          empty={!writeups.length}
          emptyContent={t('admin.contests.teamDetail.empty.writeups')}
          footer={
            <Pagination
              total={Math.ceil(count / TEAM_DETAIL_PAGE_SIZE)}
              current={page}
              onChange={onPageChange}
              showTotal
              totalItems={count}
            />
          }
        />
      )}
    </section>
  );
}
