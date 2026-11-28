import { useTranslation } from 'react-i18next';
import Button from '@/components/common/Button';
import { CHALLENGE_MODES } from '@/components/features/Admin/challenges/editor/guideModel.js';
import { GuideErrors } from '@/components/features/Admin/challenges/editor/GuideFields.jsx';

// 形态决定容器的落地方式，选中后表单只保留该形态下起作用的字段。
export default function ChallengeModeSelector({ mode, errors, onChange }) {
  const { t } = useTranslation();
  const ct = (key) => t(`admin.challengeModal.composeGuide.${key}`);
  return (
    <div className="space-y-2">
      <span className="text-xs font-mono text-neutral-400">{ct('sections.mode')}</span>
      <div className="flex flex-wrap gap-2">
        {CHALLENGE_MODES.map((item) => (
          <Button key={item} size="sm" variant={item === mode ? 'primary' : 'outline'} onClick={() => onChange(item)}>
            {ct(`modes.${item}.name`)}
          </Button>
        ))}
      </div>
      <p className="text-[11px] text-neutral-500">{ct(`modes.${mode || 'pod'}.description`)}</p>
      <GuideErrors errors={errors?.mode} />
    </div>
  );
}
