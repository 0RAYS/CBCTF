import { useEffect, useRef, useState } from 'react';
import { toast } from '@/utils/toast';

export default function useGeneratorFilterSearch(api, text) {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef(null);
  const timer = useRef(null);
  const request = useRef(0);

  const clearResults = () => {
    request.current += 1;
    clearTimeout(timer.current);
    setResults([]);
    setLoading(false);
  };

  useEffect(() => {
    const closeOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) clearResults();
    };
    document.addEventListener('mousedown', closeOutside);
    return () => {
      document.removeEventListener('mousedown', closeOutside);
      clearTimeout(timer.current);
      request.current += 1;
    };
  }, []);

  const onSearch = (name) => {
    clearResults();
    const keyword = name.trim();
    if (!keyword) return;
    const session = request.current;
    timer.current = setTimeout(async () => {
      setLoading(true);
      try {
        const response = await api.challenges({ name: keyword, type: 'dynamic', limit: 10, offset: 0 });
        if (request.current !== session) return;
        setResults(response.code === 200 ? (response.data?.challenges ?? []) : []);
      } catch (error) {
        if (request.current === session) toast.danger({ description: error.message || text('toast.searchFailed') });
      } finally {
        if (request.current === session) setLoading(false);
      }
    }, 300);
  };

  return { results, loading, containerRef, onSearch, clearResults };
}
