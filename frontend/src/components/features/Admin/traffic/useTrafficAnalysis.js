import { useEffect, useState } from 'react';
import { getTrafficAnalysis, getTrafficOverlaps } from '@/api/admin/traffic.js';

export default function useTrafficAnalysis({ isOpen, victimId, contestId, teamId }) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState({});
  // The result carries the request it belongs to, so a newer request reads as loading without a state update of its own.
  const request = JSON.stringify([victimId, contestId, teamId, revision]);
  useEffect(() => {
    if (!isOpen || !victimId) return;
    const controller = new AbortController();
    const { signal } = controller;
    const load = async () => {
      try {
        const response = await getTrafficAnalysis({ contestId, teamId, victimId }, signal);
        if (signal.aborted) return;
        if (response.code !== 200) throw new Error(response.msg);
        setState({
          request,
          data: response.data,
          loading: false,
          overlapsLoading: !!contestId,
        });
        // The analysis request publishes live access evidence before querying overlaps.
        if (contestId) {
          try {
            const overlaps = await getTrafficOverlaps(contestId, signal);
            if (signal.aborted) return;
            if (overlaps.code !== 200) throw new Error(overlaps.msg);
            setState((current) => ({
              ...current,
              overlaps: overlaps.data || [],
              overlapsLoading: false,
            }));
          } catch {
            if (!signal.aborted)
              setState((current) => ({
                ...current,
                overlapsError: true,
                overlapsLoading: false,
              }));
          }
        }
      } catch {
        if (!signal.aborted) setState({ request, error: true, loading: false });
      }
    };
    void load();
    return () => controller.abort();
  }, [isOpen, request, victimId, contestId, teamId]);
  return {
    ...(state.request === request ? state : { loading: true }),
    refresh: () => setRevision((value) => value + 1),
  };
}
