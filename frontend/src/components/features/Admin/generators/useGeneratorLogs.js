import { useEffect, useEffectEvent, useState } from 'react';
import { toast } from '@/utils/toast';
import { getGeneratorResponseData } from '@/components/features/Admin/generators/generatorUtils.js';

export default function useGeneratorLogs(api, generatorId, text) {
  const [query, setQuery] = useState({ lines: 1000, delay: 0 });
  // The logs carry the request they belong to, so a newer request reads as loading and shows no text.
  const [result, setResult] = useState({ generatorId: null, query: null, content: '' });
  const loading = result.generatorId !== generatorId || result.query !== query;
  const content = loading ? '' : result.content;
  const queryLogs = useEffectEvent((lines) => api.logs(generatorId, lines));
  const reportError = useEffectEvent(() => toast.danger({ description: text('toast.logFailed') }));

  useEffect(() => {
    let active = true;
    const fetchLogs = async () => {
      try {
        const response = await queryLogs(query.lines);
        if (active) setResult({ generatorId, query, content: getGeneratorResponseData(response).logs ?? '' });
      } catch {
        if (active) {
          setResult({ generatorId, query, content: '' });
          reportError();
        }
      }
    };
    const timer = query.delay ? setTimeout(fetchLogs, query.delay) : null;
    if (!query.delay) fetchLogs();
    return () => {
      // Invalidate immediately, including while the replacement request is debouncing.
      active = false;
      clearTimeout(timer);
    };
  }, [generatorId, query]);

  const changeLines = (value) => {
    const lines = Math.min(10000, Math.max(1, Number.parseInt(value, 10) || 1000));
    setQuery((previous) => (previous.lines === lines ? previous : { lines, delay: 500 }));
  };

  return {
    lines: query.lines,
    changeLines,
    content,
    loading,
    refreshLogs: () => setQuery((previous) => ({ ...previous, delay: 0 })),
  };
}
