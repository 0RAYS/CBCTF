import { IconFilter, IconSearch } from '@tabler/icons-react';
import { motion } from 'motion/react';
import { Button } from '@/components/common';
import { useTranslation } from 'react-i18next';
import useGeneratorFilterSearch from '@/components/features/Admin/generators/useGeneratorFilterSearch';
import { INPUT_BASE_CLASS, INPUT_BORDER_CLASS } from '@/components/common/Input';

export function GeneratorFilters({ api, filters, onResetFilters, onFilterChange, text }) {
  const { t } = useTranslation();
  const { results, loading, containerRef, onSearch, clearResults } = useGeneratorFilterSearch(api, text);

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      <div className="border border-neutral-600 rounded-md bg-neutral-900 p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <IconFilter size={18} className="text-neutral-400" />
            <h3 className="text-lg font-mono text-neutral-50">{text('filters.title')}</h3>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              clearResults();
              onResetFilters();
            }}
            className="!text-neutral-400 hover:!text-neutral-300 !text-xs !h-6 !px-2"
          >
            {t('common.reset')}
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="relative" ref={containerRef}>
            <label className="block text-xs font-mono text-neutral-400 mb-1">{text('filters.challengeName')}</label>
            <div className="relative">
              <IconSearch size={14} className="absolute left-2 top-1/2 transform -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                placeholder={text('filters.searchChallengePlaceholder')}
                onChange={(event) => onSearch(event.target.value)}
                className={`${INPUT_BASE_CLASS} ${INPUT_BORDER_CLASS} w-full h-8 pl-7 pr-2 text-xs placeholder-neutral-500`}
              />
              {loading && (
                <div className="absolute right-2 top-1/2 transform -translate-y-1/2">
                  <div className="w-3 h-3 border border-geek-400 border-t-transparent rounded-full animate-spin" />
                </div>
              )}
            </div>
            {results.length > 0 && (
              <div className="dropdown-custom max-h-32">
                {results.map((challenge) => (
                  <div
                    key={challenge.id}
                    className="dropdown-option text-xs"
                    onClick={() => {
                      onFilterChange('challenge_id', challenge.id.toString());
                      clearResults();
                    }}
                  >
                    {challenge.name || text('filters.challengeFallback', { id: challenge.id })}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {filters.challenge_id && (
          <div className="mt-3 pt-3 border-t border-neutral-300/20">
            <div className="flex flex-wrap gap-2">
              <span className="px-2 py-1 text-xs font-mono rounded border bg-green-400/20 text-green-400 border-green-400/30">
                {text('filters.challengeIdLabel')}: {filters.challenge_id}
                <button
                  type="button"
                  onClick={() => onFilterChange('challenge_id', '')}
                  className="ml-1 hover:text-red-400"
                  aria-label={`${text('filters.challengeIdLabel')}: ${filters.challenge_id}`}
                >
                  ×
                </button>
              </span>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}
