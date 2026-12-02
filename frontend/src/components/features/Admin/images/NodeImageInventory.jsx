import { useTranslation } from 'react-i18next';
import { IconServer } from '@tabler/icons-react';
import { Card, Chip, EmptyState } from '@/components/common';
import {
  IMAGE_STATE_COLORS,
  IMAGE_STATE_MISSING,
  IMAGE_STATE_UNVERIFIED,
  imageState,
  nodeImages,
} from '@/components/features/Admin/images/imageModel';

function ImageList({ node, images, emptyText }) {
  const { t } = useTranslation();
  if (images.length === 0) {
    return <div className="text-sm font-mono text-neutral-500">{emptyText}</div>;
  }
  return (
    <div className="flex flex-wrap gap-2 max-h-60 overflow-y-auto pr-1">
      {images.map((imageName) => {
        const state = imageState(node, imageName);
        return (
          <div
            key={imageName}
            className="flex items-center gap-2 rounded-md border border-neutral-300/20 bg-black/30 px-3 py-2"
          >
            <span className="break-all text-xs font-mono text-neutral-200">{imageName}</span>
            <Chip
              label={t(`admin.contests.imagesPull.state.${state}`)}
              variant="tag"
              size="sm"
              colorClass={IMAGE_STATE_COLORS[state]}
            />
          </div>
        );
      })}
    </div>
  );
}

export default function NodeImageInventory({ scopeKey, nodes, imageCount, filteredTargetImages }) {
  const { t } = useTranslation();

  return (
    <Card variant="default" padding="md" animate>
      <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
        <div>
          <h2 className="text-lg font-mono text-neutral-50">{t(`${scopeKey}.statusTitle`)}</h2>
          <p className="mt-2 text-sm font-mono text-neutral-400 font-mono leading-6">
            {t(`${scopeKey}.statusSubtitle`)}
          </p>
        </div>
        <Chip
          label={t('admin.contests.imagesPull.summary.total', { count: imageCount })}
          variant="tag"
          colorClass="border-neutral-300/30 text-neutral-300"
        />
      </div>
      {nodes.length === 0 ? (
        <EmptyState title={t('admin.contests.imagesPull.empty')} />
      ) : (
        <div className="space-y-4">
          {nodes.map((node) => {
            const held = nodeImages(node);
            const presentImages = filteredTargetImages.filter((image) => held.includes(image));
            const missingImages = filteredTargetImages.filter(
              (image) => imageState(node, image) === IMAGE_STATE_MISSING
            );
            const unverifiedImages = filteredTargetImages.filter(
              (image) => imageState(node, image) === IMAGE_STATE_UNVERIFIED
            );
            return (
              <div key={node.node} className="rounded-md border border-neutral-300/20 bg-black/20 p-4">
                <div className="flex flex-wrap items-center justify-between gap-4 mb-3">
                  <div className="flex items-center gap-2">
                    <IconServer size={16} className="text-neutral-400" />
                    <span className="text-sm font-mono text-neutral-50">{node.node}</span>
                  </div>
                  <Chip
                    label={t('admin.contests.imagesPull.selection.nodeImages', { count: held.length })}
                    variant="tag"
                  />
                </div>
                <div className="space-y-3">
                  <div>
                    <div className="text-xs font-mono text-neutral-500 mb-2">
                      {t('admin.contests.imagesPull.node.presentTitle')}
                    </div>
                    <ImageList
                      node={node}
                      images={presentImages}
                      emptyText={t('admin.contests.imagesPull.node.noPresent')}
                    />
                  </div>
                  <div className="pt-3 border-t border-neutral-300/10">
                    <div className="text-xs font-mono text-neutral-500 mb-2">{t(`${scopeKey}.node.missingTitle`)}</div>
                    <ImageList node={node} images={missingImages} emptyText={t(`${scopeKey}.node.noMissing`)} />
                  </div>
                  <div className="pt-3 border-t border-neutral-300/10">
                    <div className="text-xs font-mono text-neutral-500 mb-2">
                      {t(`${scopeKey}.node.unverifiedTitle`)}
                    </div>
                    <ImageList node={node} images={unverifiedImages} emptyText={t(`${scopeKey}.node.noUnverified`)} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
