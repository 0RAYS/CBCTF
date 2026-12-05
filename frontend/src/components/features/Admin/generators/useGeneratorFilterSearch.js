import { toast } from '@/utils/toast';
import useFilterSearch from '@/components/features/Admin/useFilterSearch';

// 生成器的筛选项按名称搜索动态题目。
export default function useGeneratorFilterSearch(api, text) {
  const { results, loading, containers, onSearch, clearResults } = useFilterSearch({
    keys: ['challenges'],
    search: async (keyword) => {
      const response = await api.challenges({ name: keyword, type: 'dynamic', limit: 10, offset: 0 });
      return response.code === 200 ? (response.data?.challenges ?? []) : [];
    },
    onError: (error) => toast.danger({ description: error.message || text('toast.searchFailed') }),
  });

  return {
    results: results.challenges,
    loading: loading.challenges,
    containerRef: containers.challenges,
    onSearch: (name) => onSearch('challenges', name),
    clearResults: () => clearResults('challenges'),
  };
}
