import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FieldHintContent } from '@/components/features/Admin/challenges/editor/FieldHint.jsx';
import { CONTAINER_FIELD_IDS } from '@/components/features/Admin/challenges/editor/containerFields.js';

/** 容器配置的可用字段清单,点击字段展开提示小窗。 */
export default function ContainerFieldGuide() {
  const { t } = useTranslation();
  const [openField, setOpenField] = useState(null);

  return (
    <div className="rounded-md border border-neutral-700/70 bg-black/20 p-3">
      <div className="text-xs font-mono text-neutral-400">{t('admin.challengeModal.fieldHints.title')}</div>
      <p className="mt-1 text-[11px] font-mono text-neutral-500 leading-5">
        {t('admin.challengeModal.fieldHints.description')}
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {CONTAINER_FIELD_IDS.map((field) => (
          <button
            key={field}
            type="button"
            onClick={() => setOpenField(openField === field ? null : field)}
            className={`rounded border px-2 py-1 font-mono text-[11px] transition-colors ${
              openField === field
                ? 'border-geek-400/60 bg-geek-400/15 text-geek-300'
                : 'border-neutral-700 bg-neutral-900/60 text-neutral-400 hover:border-geek-400/40 hover:text-neutral-200'
            }`}
          >
            {t(`admin.challengeModal.fieldHints.names.${field}`)}
          </button>
        ))}
      </div>
      {openField && (
        <div className="mt-3 rounded-md border border-neutral-700/70 bg-neutral-900/60 p-3">
          <div className="mb-2 font-mono text-xs text-geek-300 break-all">
            {t(`admin.challengeModal.fieldHints.names.${openField}`)}
          </div>
          <FieldHintContent field={openField} />
        </div>
      )}
    </div>
  );
}
