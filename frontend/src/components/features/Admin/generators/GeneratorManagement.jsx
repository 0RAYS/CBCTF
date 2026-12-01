import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { GeneratorFilters } from '@/components/features/Admin/generators/GeneratorFilters';
import { GeneratorStats } from '@/components/features/Admin/generators/GeneratorStats';
import GeneratorTable from '@/components/features/Admin/generators/GeneratorTable';
import GeneratorStartDialog from '@/components/features/Admin/generators/GeneratorStartDialog';
import GeneratorLogDialog from '@/components/features/Admin/generators/GeneratorLogDialog';
import GeneratorDetailDialog from '@/components/features/Admin/generators/GeneratorDetailDialog';
import useGeneratorSession from '@/components/features/Admin/generators/useGeneratorSession.js';

export default function GeneratorManagement({ api, contestId }) {
  const { t } = useTranslation();
  const text = (key, options) => t(`admin.generators.${key}`, options);
  const session = useGeneratorSession(api, text);
  const [logGenerator, setLogGenerator] = useState(null);
  const [detailGenerator, setDetailGenerator] = useState(null);

  return (
    <div className="w-full mx-auto space-y-6">
      <GeneratorStats stats={session.stats} t={t} />
      <GeneratorFilters
        api={api}
        filters={session.filters}
        onResetFilters={session.onResetFilters}
        onFilterChange={session.onFilterChange}
        text={text}
      />
      <GeneratorTable
        session={session}
        contestId={contestId}
        onViewLogs={setLogGenerator}
        onOpenDetail={setDetailGenerator}
        text={text}
        t={t}
      />

      {session.startModalOpen && (
        <GeneratorStartDialog
          challenges={session.dynamicChallenges}
          counts={session.startCounts}
          setCounts={session.setStartCounts}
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
        <GeneratorDetailDialog
          generator={detailGenerator}
          onClose={() => setDetailGenerator(null)}
          loadStatus={api.status}
          loadRunLogs={api.runLogs}
          runLogRoute={api.runLogRoute}
          text={text}
          t={t}
        />
      )}
    </div>
  );
}
