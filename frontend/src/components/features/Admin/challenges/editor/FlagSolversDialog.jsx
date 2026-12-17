import { useEffect, useState } from 'react';
import { IconTrophy } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { Modal } from '@/components/common';
import { getFlagSolvers } from '@/api/admin/challenge';
import { toast } from '@/utils/toast';
import { useUserDetailDialog } from '@/components/features/Admin/details/useUserDetailDialog';
import { useTeamDetailDialog } from '@/components/features/Admin/details/useTeamDetailDialog';
import TruncatedText from '@/components/common/TruncatedText';
import { formatDateTime } from '@/utils/format';

// User and team split the table; rank, score and solved-at keep their fixed widths.
const FLEX_COLUMN_WIDTH = '50%';

function FlagSolversModal({ isOpen, onClose, flagIndex, contestId, challengeId, flagId }) {
  const { t, i18n } = useTranslation();
  // The rows carry the request they belong to, so a newer request reads as loading and shows no rows.
  const request = `${challengeId}:${flagId}`;
  const [result, setResult] = useState({ request: null, solvers: [] });
  const loading = isOpen && !!flagId && result.request !== request;
  const solvers = loading ? [] : result.solvers;

  const { openUserDetail, renderUserDetailDialog } = useUserDetailDialog();
  const { openTeamDetail, renderTeamDetailDialog } = useTeamDetailDialog(contestId);

  useEffect(() => {
    if (!isOpen || !flagId) return;
    let cancelled = false;
    getFlagSolvers(challengeId, flagId)
      .then((res) => {
        if (!cancelled) setResult({ request, solvers: res.code === 200 ? (res.data?.solvers ?? []) : [] });
      })
      .catch((err) => {
        if (!cancelled) {
          setResult({ request, solvers: [] });
          toast.danger({ description: err.message });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, flagId, challengeId, request]);

  if (!isOpen) return null;

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        size="lg"
        title={t('admin.challengeModal.solversModal.title', { index: flagIndex + 1 })}
      >
        <div className="p-4 max-h-[60vh] overflow-y-auto table-scroll">
          {loading ? (
            <p className="text-center text-sm font-mono text-neutral-400 py-8">{t('common.loading')}</p>
          ) : solvers.length === 0 ? (
            <p className="text-center text-sm font-mono text-neutral-500 py-8">
              {t('admin.challengeModal.solversModal.empty')}
            </p>
          ) : (
            <table className="table-adaptive text-sm font-mono" style={{ '--table-min-width': '640px' }}>
              <thead>
                <tr className="border-b border-neutral-700 text-neutral-400">
                  <th className="text-left py-2 pr-4 w-12" scope="col">
                    {t('common.rank')}
                  </th>
                  <th className="text-left py-2 pr-4" scope="col" style={{ width: FLEX_COLUMN_WIDTH }}>
                    {t('admin.challengeModal.solversModal.columns.user')}
                  </th>
                  <th className="text-left py-2 pr-4" scope="col" style={{ width: FLEX_COLUMN_WIDTH }}>
                    {t('admin.challengeModal.solversModal.columns.team')}
                  </th>
                  <th className="text-right py-2 pr-4 w-28" scope="col">
                    {t('common.score')}
                  </th>
                  <th className="text-right py-2 w-40" scope="col">
                    {t('admin.challengeModal.solversModal.columns.solvedAt')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {solvers.map((solver, i) => (
                  <tr key={i} className="border-b border-neutral-800 hover:bg-white/5 transition-colors">
                    <td className="py-2 pr-4">
                      {i === 0 ? (
                        <IconTrophy size={16} className="text-yellow-400" />
                      ) : i === 1 ? (
                        <IconTrophy size={16} className="text-neutral-300" />
                      ) : i === 2 ? (
                        <IconTrophy size={16} className="text-amber-400" />
                      ) : (
                        <span className="text-neutral-400">{i + 1}</span>
                      )}
                    </td>
                    <td className="py-2 pr-4">
                      {solver.user_id ? (
                        <button
                          className="block max-w-full text-neutral-200 hover:text-geek-400 transition-colors cursor-pointer text-left"
                          onClick={() => openUserDetail(solver.user_id)}
                        >
                          <TruncatedText>{solver.user_name || '—'}</TruncatedText>
                        </button>
                      ) : (
                        <TruncatedText className="text-neutral-200">{solver.user_name || '—'}</TruncatedText>
                      )}
                    </td>
                    <td className="py-2 pr-4">
                      {solver.team_id ? (
                        <button
                          className="block max-w-full text-neutral-300 hover:text-geek-400 transition-colors cursor-pointer text-left"
                          onClick={() => openTeamDetail(solver.team_id)}
                        >
                          <TruncatedText>{solver.team_name || '—'}</TruncatedText>
                        </button>
                      ) : (
                        <TruncatedText className="text-neutral-300">{solver.team_name || '—'}</TruncatedText>
                      )}
                    </td>
                    <td className="py-2 pr-4 text-right text-geek-400">
                      <TruncatedText>{solver.score}</TruncatedText>
                    </td>
                    <td className="py-2 text-right text-neutral-400 text-xs">
                      <TruncatedText>
                        {solver.solved_at ? formatDateTime(solver.solved_at, i18n.language) : '—'}
                      </TruncatedText>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Modal>

      {renderUserDetailDialog()}
      {renderTeamDetailDialog()}
    </>
  );
}

export default FlagSolversModal;
