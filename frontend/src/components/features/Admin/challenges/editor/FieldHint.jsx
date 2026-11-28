import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { IconInfoCircle } from '@tabler/icons-react';

const SECTIONS = ['purpose', 'usage', 'condition', 'impact'];

/** 字段提示内容:作用、使用方式、生效条件与影响。 */
export function FieldHintContent({ field }) {
  const { t } = useTranslation();
  return (
    <div className="space-y-2">
      {SECTIONS.map((section) => (
        <div key={section}>
          <div className="text-[11px] font-mono text-neutral-500">
            {t(`admin.challengeModal.fieldHints.sections.${section}`)}
          </div>
          <p className="text-xs text-neutral-300 leading-5 [overflow-wrap:anywhere]">
            {t(`admin.challengeModal.fieldHints.fields.${field}.${section}`)}
          </p>
        </div>
      ))}
    </div>
  );
}

/** 字段提示按钮:点击后展开一个小窗口解释该字段。 */
export default function FieldHint({ field }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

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

  return (
    <span ref={rootRef} className="relative inline-flex">
      <button
        type="button"
        className="text-neutral-500 hover:text-geek-400 transition-colors"
        // 提示按钮位于 label 内,阻止点击冒泡到表单控件。
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setOpen((value) => !value);
        }}
        aria-label={t('admin.challengeModal.fieldHints.open')}
        aria-expanded={open}
      >
        <IconInfoCircle size={13} />
      </button>
      {open && (
        <div className="absolute z-40 left-0 top-full mt-1 w-72 max-w-[80vw] rounded-md border border-neutral-600/70 bg-neutral-900/95 p-3 shadow-2xl backdrop-blur-sm">
          <div className="mb-2 font-mono text-xs text-geek-300 break-all">
            {t(`admin.challengeModal.fieldHints.names.${field}`)}
          </div>
          <FieldHintContent field={field} />
        </div>
      )}
    </span>
  );
}
