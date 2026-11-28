import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { IconBan, IconCheck, IconPlayerPlay, IconRefresh, IconTrash, IconX } from '@tabler/icons-react';
import { Button, Pagination, StatCard } from '@/components/common';
import AutoRefreshControl from '@/components/common/AutoRefreshControl';
import GeneratorList from '@/components/features/Admin/generators/GeneratorList';
import GeneratorStartDialog from '@/components/features/Admin/generators/GeneratorStartDialog';
import GeneratorLogDialog from '@/components/features/Admin/generators/GeneratorLogDialog';
import GeneratorDetailDialog from '@/components/features/Admin/generators/GeneratorDetailDialog';
import useGeneratorSession from '@/components/features/Admin/generators/useGeneratorSession.js';
import { GENERATOR_PAGE_SIZE, getGeneratorPageStats } from '@/components/features/Admin/generators/generatorUtils.js';
import BatchResultPanel from '@/components/features/Admin/batch/BatchResultPanel.jsx';

export default function GeneratorManagement({ api }) {
  const { t } = useTranslation();
  const text = (key, options) => t(`admin.generators.${key}`, options);
  const session = useGeneratorSession(api, text);
  const [logGenerator, setLogGenerator] = useState(null);
  const [detailGenerator, setDetailGenerator] = useState(null);
  const stats = getGeneratorPageStats(session.generators);

  return (
    <div className="flex flex-col min-w-0 gap-6 p-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard title={text('stats.total')} value={session.totalCount} icon={<IconPlayerPlay size={20} />} />
        <StatCard title={text('stats.successes')} value={stats.successes} icon={<IconCheck size={20} />} />
        <StatCard title={text('stats.failures')} value={stats.failures} icon={<IconX size={20} />} />
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        <AutoRefreshControl value={session.refreshInterval} onChange={session.setRefreshInterval} />
        <Button variant="ghost" size="sm" onClick={session.refresh} icon={<IconRefresh size={14} />}>
          {t('common.refresh')}
        </Button>
        <Button variant="primary" size="sm" onClick={session.openStart} icon={<IconPlayerPlay size={14} />}>
          {text('startButton')}
        </Button>
        <Button
          variant={session.showDeleted ? 'danger' : 'ghost'}
          size="sm"
          onClick={session.toggleShowDeleted}
          icon={<IconTrash size={14} />}
        >
          {text('showDeleted')}
        </Button>
        {session.selectedIds.length > 0 && (
          <Button
            variant="danger"
            size="sm"
            onClick={session.stop}
            disabled={Boolean(session.pendingOperation)}
            loading={session.pendingOperation === 'stop'}
            icon={<IconBan size={14} />}
          >
            {text('stopButton')} ({session.selectedIds.length})
          </Button>
        )}
      </div>

      <GeneratorList
        session={session}
        onViewLogs={setLogGenerator}
        onOpenDetail={setDetailGenerator}
        text={text}
        t={t}
      />
      <BatchResultPanel result={session.batchResult} queued />
      {session.totalCount > GENERATOR_PAGE_SIZE && (
        <Pagination
          current={session.currentPage}
          total={Math.ceil(session.totalCount / GENERATOR_PAGE_SIZE)}
          totalItems={session.totalCount}
          showTotal
          onChange={session.changePage}
        />
      )}

      {session.startModalOpen && (
        <GeneratorStartDialog
          challenges={session.dynamicChallenges}
          counts={session.startCounts}
          setCounts={session.setStartCounts}
          batchResult={session.batchResult}
          pendingOperation={session.pendingOperation}
          onStart={session.start}
          onClose={session.closeStart}
          text={text}
          t={t}
        />
      )}
      {logGenerator && (
        <GeneratorLogDialog
          key={logGenerator.id}
          api={api}
          generator={logGenerator}
          onClose={() => setLogGenerator(null)}
          text={text}
          t={t}
        />
      )}
      {detailGenerator && (
        <GeneratorDetailDialog generator={detailGenerator} onClose={() => setDetailGenerator(null)} text={text} t={t} />
      )}
    </div>
  );
}
