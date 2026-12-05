import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { IconSearch, IconSelector } from '@tabler/icons-react';
import { Input, Spinner } from '@/components/common';
import { getContestList } from '@/api/admin/contest';
import { useDebounce } from '@/hooks';
import { selectClass } from '@/components/features/Admin/challenges/editor/editorStyles.js';

/** 比赛搜索选择器：点击后展开下拉框，按名称过滤后选择一项。 */
export default function ContestSearchSelect({
  value = 'all',
  onChange,
  allowAll = false,
  allowUnassigned = false,
  selectedName = '',
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  // The options carry the keyword they were loaded for, so a newer keyword
  // reads as loading without a state update of its own.
  const [result, setResult] = useState({ query: null, options: [] });
  const [picked, setPicked] = useState(null);
  const debouncedQuery = useDebounce(query, 300);
  const rootRef = useRef(null);
  const options = result.options;
  const loading = open && result.query !== debouncedQuery;

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    getContestList({ limit: 20, offset: 0, name: debouncedQuery })
      .then((response) => {
        if (cancelled) return;
        setResult({ query: debouncedQuery, options: response.code === 200 ? response.data?.contests || [] : [] });
      })
      .catch(() => {
        if (!cancelled) setResult({ query: debouncedQuery, options: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [debouncedQuery, open]);

  useEffect(() => {
    if (!open) return undefined;
    const dismiss = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    const keydown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', dismiss, true);
    document.addEventListener('keydown', keydown, true);
    return () => {
      document.removeEventListener('pointerdown', dismiss, true);
      document.removeEventListener('keydown', keydown, true);
    };
  }, [open]);

  const allLabel = t('admin.challenge.contestSearch.all');
  const unassignedLabel = t('admin.challengeModal.contest.unassigned');
  const pick = (option) => {
    setPicked(option);
    setOpen(false);
    onChange(option.id);
  };
  const selectedOption = options.find((contest) => String(contest.id) === value);
  const selectedLabel =
    value === 'all'
      ? allLabel
      : value === '0'
        ? unassignedLabel
        : (selectedOption?.name ?? (picked?.id === value ? picked.name : '')) || selectedName || `#${value}`;
  const rowClass = (optionValue) =>
    `flex w-full items-center justify-between gap-2 px-3 py-2 text-left font-mono text-sm transition-colors ${
      value === optionValue ? 'bg-geek-400/15 text-geek-300' : 'text-neutral-300 hover:bg-neutral-800/60'
    }`;

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        className={`${selectClass} flex w-full items-center justify-between gap-2 text-left font-mono`}
        onClick={() => {
          setQuery('');
          setOpen((value) => !value);
        }}
        aria-expanded={open}
      >
        <span className="truncate">{selectedLabel}</span>
        <IconSelector size={16} className="shrink-0 text-neutral-500" />
      </button>
      {open && (
        <div className="absolute z-30 mt-1 w-full space-y-2 rounded-md border border-neutral-700/70 bg-neutral-900/95 p-2 shadow-2xl backdrop-blur-sm">
          <Input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('admin.challenge.contestSearch.placeholder')}
            icon={<IconSearch size={16} />}
            iconRight={loading && <Spinner size="sm" />}
          />
          <div className="max-h-56 overflow-y-auto rounded-md border border-neutral-700/70">
            {allowAll && (
              <button type="button" className={rowClass('all')} onClick={() => pick({ id: 'all', name: allLabel })}>
                {allLabel}
              </button>
            )}
            {allowUnassigned && (
              <button type="button" className={rowClass('0')} onClick={() => pick({ id: '0', name: unassignedLabel })}>
                {unassignedLabel}
              </button>
            )}
            {options.map((contest) => (
              <button
                key={contest.id}
                type="button"
                className={rowClass(String(contest.id))}
                onClick={() => pick({ id: String(contest.id), name: contest.name })}
              >
                <span className="truncate">{contest.name}</span>
                <span className="shrink-0 text-xs text-neutral-500">#{contest.id}</span>
              </button>
            ))}
            {options.length === 0 && !loading && (
              <p className="px-3 py-3 font-mono text-sm text-neutral-500">{t('admin.challenge.contestSearch.empty')}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
