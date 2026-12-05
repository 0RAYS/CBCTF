import { useTranslation } from 'react-i18next';
import { toast } from '@/utils/toast';
import useFilterSearch from '@/components/features/Admin/useFilterSearch';

const SEARCH_KEYS = ['users', 'teams', 'challenges'];
const KEY_BY_MODEL = { User: 'users', Team: 'teams', Challenge: 'challenges' };

// 容器题的三类筛选项各自搜索,比赛内只保留名称命中关键字的前十条题目。
export default function useVictimFilterSearch(scope) {
  const { t } = useTranslation();
  const { results, loading, containers, onSearch, clearResults } = useFilterSearch({
    keys: SEARCH_KEYS,
    search: async (keyword, key) => {
      const response = await scope.search[key](keyword);
      const list = response.code === 200 ? response.data[key] || [] : [];
      if (key !== 'challenges' || !scope.contestId) return list;
      return list.filter((challenge) => challenge.name?.toLowerCase().includes(keyword.toLowerCase())).slice(0, 10);
    },
    onError: (error) => toast.danger({ description: error.message || t(`${scope.translationKey}.toast.searchFailed`) }),
  });

  return {
    searchResults: results,
    searchLoading: loading,
    usersSearchRef: containers.users,
    teamsSearchRef: containers.teams,
    challengesSearchRef: containers.challenges,
    onSearch: (model, name) => onSearch(KEY_BY_MODEL[model], name),
    clearResults,
    resetSearch: () => SEARCH_KEYS.forEach(clearResults),
  };
}
