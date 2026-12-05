import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getChallengeCategories, getChallengeList } from '@/api/challenge';
import { toast } from '@/utils/toast';
import {
  mapChallengeStatusToViewModel,
  normalizeCategories,
} from '@/components/features/CTFGame/Challenges/models/challengeViewModel';

export default function useChallengeList(contestId, { enabled = true } = {}) {
  const { t } = useTranslation();
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [unsolvedOnly, setUnsolvedOnly] = useState(false);
  const [revision, setRevision] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const categoriesRequestRef = useRef(0);
  const pageSize = 20;

  // The rows carry the request they belong to, so a newer request reads as
  // loading without a state update of its own.
  const listKey = JSON.stringify([contestId, currentPage, selectedCategory, unsolvedOnly, revision]);
  const [listResult, setListResult] = useState({ key: null, challenges: [], count: 0, error: null });
  // A disabled list drops what it loaded before the render commits.
  const [seenEnabled, setSeenEnabled] = useState(enabled);
  if (seenEnabled !== enabled) {
    setSeenEnabled(enabled);
    setCategories([]);
    setListResult((previous) => ({ ...previous, key: null, challenges: [], count: 0 }));
  }
  const challenges = listResult.challenges;
  const totalCount = listResult.count;
  const isLoading = enabled && listResult.key !== listKey;
  const error = enabled && listResult.key !== listKey ? null : listResult.error;

  const refreshCategories = () => {
    const request = ++categoriesRequestRef.current;
    return getChallengeCategories(contestId)
      .then((response) => {
        if (request !== categoriesRequestRef.current) return;
        if (response.code !== 200) throw new Error(response.msg || t('game.challenges.toast.fetchCategoriesFailed'));
        setCategories(normalizeCategories(response.data));
      })
      .catch((error) => {
        if (request !== categoriesRequestRef.current) return;
        setCategories([]);
        toast.danger({ description: error.message || t('game.challenges.toast.fetchCategoriesFailed') });
      });
  };

  const loadCategories = useEffectEvent(() => refreshCategories());

  useEffect(() => {
    if (!enabled) return;
    loadCategories();
    return () => {
      categoriesRequestRef.current += 1;
    };
  }, [contestId, enabled]);

  const listFailure = useEffectEvent((message) => message || t('game.challenges.toast.fetchListFailed'));

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    const fetchList = async () => {
      try {
        const params = { limit: pageSize, offset: (currentPage - 1) * pageSize, unsolved: unsolvedOnly };
        if (selectedCategory) params.category = selectedCategory;
        const response = await getChallengeList(contestId, params);
        if (!active) return;
        if (response.code !== 200) throw new Error(listFailure(response.msg));
        const data = response.data || {};
        const lastPage = Math.max(1, Math.ceil((data.count || 0) / pageSize));
        setListResult({
          key: listKey,
          challenges: (data.challenges || []).map((challenge) => mapChallengeStatusToViewModel(challenge)),
          count: data.count || 0,
          error: null,
        });
        if (currentPage > lastPage) setCurrentPage(lastPage);
      } catch (error) {
        if (!active) return;
        setListResult({ key: listKey, challenges: [], count: 0, error: listFailure(error.message) });
      }
    };
    fetchList();
    return () => {
      active = false;
    };
  }, [contestId, currentPage, selectedCategory, unsolvedOnly, revision, enabled, listKey]);

  const refresh = () => setRevision((value) => value + 1);
  const updateChallenge = (challenge) => {
    setListResult((previous) => ({
      ...previous,
      challenges: previous.challenges.map((item) => (item.id === challenge.id ? challenge : item)),
    }));
  };

  return {
    refresh,
    refreshCategories,
    updateChallenge,
    boardProps: {
      categories,
      selectedCategory,
      onCategoryChange: (category) => {
        setSelectedCategory((previous) => (previous === category ? '' : category));
        setCurrentPage(1);
      },
      unsolvedOnly,
      onSolvedFilterChange: () => {
        setUnsolvedOnly((previous) => !previous);
        setCurrentPage(1);
      },
      challenges,
      totalCount,
      currentPage,
      pageSize,
      onPageChange: setCurrentPage,
      isLoading,
      error,
      onRetry: refresh,
    },
  };
}
