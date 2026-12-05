import { useEffect, useRef, useState } from 'react';

const emptyLists = (keys, value) => Object.fromEntries(keys.map((key) => [key, value]));

// useFilterSearch 按 key 维护防抖搜索列表:输入停顿 delay 毫秒后请求,
// 同 key 更早的响应、清空后的响应与卸载后的响应都被丢弃,点击容器外清空对应列表。
// search(keyword, key) 返回该列表的条目,onError(error, key) 负责提示失败。
export default function useFilterSearch({ keys, search, onError, delay = 300 }) {
  const [results, setResults] = useState(() => emptyLists(keys, []));
  const [loading, setLoading] = useState(() => emptyLists(keys, false));
  const [containers] = useState(() => Object.fromEntries(keys.map((key) => [key, { current: null }])));
  const timers = useRef({});
  const requests = useRef({});

  const clearResults = (key) => {
    requests.current[key] = (requests.current[key] || 0) + 1;
    clearTimeout(timers.current[key]);
    setResults((previous) => ({ ...previous, [key]: [] }));
    setLoading((previous) => ({ ...previous, [key]: false }));
  };

  useEffect(() => {
    const closeOutside = (event) => {
      Object.entries(containers).forEach(([key, container]) => {
        if (container.current && !container.current.contains(event.target)) clearResults(key);
      });
    };
    const currentTimers = timers.current;
    const currentRequests = requests.current;
    document.addEventListener('mousedown', closeOutside);
    return () => {
      document.removeEventListener('mousedown', closeOutside);
      Object.values(currentTimers).forEach(clearTimeout);
      Object.keys(currentRequests).forEach((key) => {
        currentRequests[key] += 1;
      });
    };
  }, [containers]);

  const onSearch = (key, keyword) => {
    clearResults(key);
    const trimmed = keyword.trim();
    if (!trimmed) return;
    const session = requests.current[key];
    timers.current[key] = setTimeout(async () => {
      setLoading((previous) => ({ ...previous, [key]: true }));
      try {
        const list = await search(trimmed, key);
        if (requests.current[key] !== session) return;
        setResults((previous) => ({ ...previous, [key]: list }));
      } catch (error) {
        if (requests.current[key] === session) onError(error, key);
      } finally {
        if (requests.current[key] === session) setLoading((previous) => ({ ...previous, [key]: false }));
      }
    }, delay);
  };

  return { results, loading, containers, onSearch, clearResults };
}
