import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getChallengeList } from '@/api/admin/challenge';
import { copyChallengesToContest } from '@/api/admin/contest';
import { toast } from '@/utils/toast';
import ChallengePickerDialog from '@/components/features/Admin/Contests/challenges/ChallengePickerDialog';
import {
  challengeQuery,
  toggleChallengeSelection,
} from '@/components/features/Admin/Contests/challenges/challengeData.js';
import useBatchAction from '@/components/features/Admin/batch/useBatchAction.js';
import { remainingBatchIds } from '@/components/features/Admin/batch/batchModel.js';

export default function ChallengePickerSession({ contestId, categories, onClose, onAdded }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const [filters, setFilters] = useState({
    page: 1,
    type: 'all',
    category: 'all',
    name: '',
    description: '',
    contestName: '',
  });
  const [selected, setSelected] = useState([]);
  const action = useBatchAction(contestId);
  const [revision, setRevision] = useState(0);
  // The rows carry the request they belong to, so a newer request reads as loading without a state update of its own.
  const [result, setResult] = useState({ filters: null, revision: null, language: null, challenges: [], count: 0 });
  const challenges = result.challenges;
  const count = result.count;
  const loading = result.filters !== filters || result.revision !== revision || result.language !== language;
  useEffect(() => {
    let cancelled = false;
    getChallengeList(challengeQuery(filters))
      .then((response) => {
        if (cancelled) return;
        if (response.code !== 200)
          throw new Error(response.msg || t('admin.contests.challenges.toast.fetchPoolFailed'));
        setResult({
          filters,
          revision,
          language,
          challenges: response.data?.challenges || [],
          count: response.data?.count || 0,
        });
      })
      .catch((error) => {
        if (!cancelled) {
          setResult((previous) => ({ ...previous, filters, revision, language, challenges: [] }));
          toast.danger({ description: error.message });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [filters, revision, language, t]);
  const changeFilter = (key, value) => {
    setFilters((previous) => ({ ...previous, page: 1, [key]: value }));
  };
  const copy = async () => {
    if (!selected.length) return;
    const ids = selected.map((item) => item.id);
    await action.run(() => copyChallengesToContest(contestId, ids), {
      nested: true,
      successMessage: t('admin.contests.challenges.toast.copySuccess'),
      failureMessage: t('admin.contests.challenges.toast.copyFailed'),
      onResult: (batch) => {
        const remaining = batch ? remainingBatchIds(ids, batch) : [];
        setSelected((current) => current.filter((item) => !ids.includes(item.id) || remaining.includes(item.id)));
        setRevision((value) => value + 1);
        onAdded();
        if (!batch || batch.status === 'success') onClose();
      },
    });
  };
  return (
    <ChallengePickerDialog
      isOpen
      challenges={challenges}
      selectedChallenges={selected}
      categories={categories}
      totalCount={count}
      currentPage={filters.page}
      pageSize={10}
      loading={loading}
      saving={action.pending}
      searchQuery={filters.name}
      descQuery={filters.description}
      type={filters.type}
      category={filters.category}
      contestName={filters.contestName}
      onClose={() => {
        if (!action.pending) onClose();
      }}
      onConfirm={copy}
      onSearch={(value) => changeFilter('name', value)}
      onDescSearch={(value) => changeFilter('description', value)}
      onFilterCategoryChange={(value) => changeFilter('category', value)}
      onFilterTypeChange={(value) => changeFilter('type', value)}
      onFilterContestNameChange={(value) => changeFilter('contestName', value)}
      onPageChange={(value) => changeFilter('page', value)}
      onSelect={(challenge) => setSelected((previous) => toggleChallengeSelection(previous, challenge))}
    />
  );
}
