import { useTranslation } from 'react-i18next';
import { IconCheck, IconDownload, IconSearch } from '@tabler/icons-react';
import { Button, Card, Chip, EmptyState, Input } from '@/components/common';
import {
  buildTargetKey,
  imageCoverage,
  IMAGE_COVERAGE_COLORS,
  imageState,
  missingTargetKeys,
  selectableTargetKeys,
  updatableTargetKeys,
} from '@/components/features/Admin/images/imageModel';

export default function ImageTargetSelection({
  scopeKey,
  nodes,
  targetImages,
  pullPolicy,
  filteredTargetImages,
  selectedTargetKeys,
  filterText,
  onFilterChange,
  onTargetToggle,
  onToggleAllTargets,
  onSelectMissingTargets,
  onSelectUpdatableTargets,
  onClearTargets,
  onPullFromSelection,
  submitting,
}) {
  const { t } = useTranslation();
  const selectableKeys = new Set(selectableTargetKeys(nodes, targetImages, pullPolicy));
  const allTargetCount = selectableKeys.size;
  const missingTargetCount = missingTargetKeys(nodes, targetImages).length;
  const updatableTargetCount = updatableTargetKeys(nodes, targetImages).length;

  return (
    <Card variant="default" padding="md" animate className="flex h-full min-w-0 flex-col">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
        <div>
          <h2 className="text-lg font-mono text-neutral-50">{t(`${scopeKey}.selection.title`)}</h2>
          <p className="mt-2 text-sm font-mono text-neutral-400 leading-6">{t(`${scopeKey}.selection.subtitle`)}</p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={onToggleAllTargets}
            disabled={allTargetCount === 0}
            className="min-w-fit shrink-0 whitespace-nowrap"
          >
            {allTargetCount > 0 && selectedTargetKeys.length === allTargetCount
              ? t('admin.contests.imagesPull.actions.deselectAllTargets')
              : t('admin.contests.imagesPull.actions.selectAllTargets')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={onSelectMissingTargets}
            disabled={missingTargetCount === 0}
            className="min-w-fit shrink-0 whitespace-nowrap"
          >
            {t('admin.contests.imagesPull.actions.selectMissingImages', { count: missingTargetCount })}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={onSelectUpdatableTargets}
            disabled={updatableTargetCount === 0}
            className="min-w-fit shrink-0 whitespace-nowrap"
          >
            {t('admin.contests.imagesPull.actions.selectUpdatableImages', { count: updatableTargetCount })}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClearTargets}
            disabled={selectedTargetKeys.length === 0}
            className="min-w-fit shrink-0 whitespace-nowrap"
          >
            {t('admin.contests.imagesPull.actions.clearTargets')}
          </Button>
        </div>
      </div>
      <div className="mb-4">
        <Input
          value={filterText}
          onChange={(e) => onFilterChange(e.target.value)}
          placeholder={t('admin.contests.imagesPull.filters.placeholder')}
          icon={<IconSearch size={16} />}
          className="font-mono"
        />
      </div>
      <div className="rounded-md border border-neutral-300/20 bg-black/20 p-4">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-3">
          <div>
            <div className="text-sm font-mono text-neutral-300">{t(`${scopeKey}.intersection.title`)}</div>
            <p className="mt-1 text-xs font-mono text-neutral-500 leading-5">
              {t(`${scopeKey}.intersection.subtitle`)}
            </p>
          </div>
          <div className="text-xs font-mono text-neutral-500">
            {t('admin.contests.imagesPull.selection.selectedTargets', { count: selectedTargetKeys.length })}
          </div>
        </div>
        {filteredTargetImages.length === 0 ? (
          <EmptyState title={t(`${scopeKey}.intersection.empty`)} />
        ) : (
          <div className="max-h-130 overflow-y-auto pr-1 space-y-2">
            {filteredTargetImages.map((imageName) => (
              <div key={imageName} className="rounded-md border border-neutral-300/20 bg-black/20 p-3">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span className="break-all text-sm font-mono text-neutral-50">{imageName}</span>
                  <Chip
                    label={t(`admin.contests.imagesPull.coverage.${imageCoverage(nodes, imageName)}`)}
                    variant="tag"
                    size="sm"
                    colorClass={IMAGE_COVERAGE_COLORS[imageCoverage(nodes, imageName)]}
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  {nodes.map((node) => {
                    const state = imageState(node, imageName);
                    const isSelected = selectedTargetKeys.includes(buildTargetKey(node.node, imageName));
                    const isSelectable = selectableKeys.has(buildTargetKey(node.node, imageName));
                    return (
                      <button
                        key={buildTargetKey(node.node, imageName)}
                        type="button"
                        disabled={!isSelectable}
                        aria-pressed={isSelected}
                        onClick={() => onTargetToggle(node.node, imageName)}
                        className={`flex items-center gap-2 rounded-md border px-3 py-2 font-mono text-sm transition-colors ${
                          !isSelectable
                            ? 'border-neutral-300/10 bg-black/10 text-neutral-500 cursor-not-allowed'
                            : isSelected
                              ? 'border-geek-400/60 bg-geek-400/10 text-geek-300'
                              : 'border-neutral-300/20 bg-black/20 text-neutral-300 hover:border-neutral-300/40'
                        }`}
                      >
                        <span>{node.node}</span>
                        <Chip
                          label={t(`admin.contests.imagesPull.status.${state}`)}
                          variant="tag"
                          size="sm"
                          colorClass={
                            state === 'present'
                              ? 'border-green-400/30 text-green-300'
                              : state === 'missing'
                                ? 'border-amber-400/30 text-amber-300'
                                : 'border-neutral-300/20 text-neutral-500'
                          }
                        />
                        {isSelected && <IconCheck size={14} />}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs font-mono text-neutral-500">{t('admin.contests.imagesPull.labels.comboHint')}</div>
          <Button
            variant="primary"
            onClick={onPullFromSelection}
            loading={submitting}
            disabled={selectedTargetKeys.length === 0}
            align="icon-left"
            icon={<IconDownload size={18} />}
          >
            {t('admin.contests.imagesPull.actions.pullSelection', { count: selectedTargetKeys.length })}
          </Button>
        </div>
      </div>
    </Card>
  );
}
