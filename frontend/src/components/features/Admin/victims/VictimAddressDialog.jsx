import { useTranslation } from 'react-i18next';
import { Modal } from '@/components/common';
import VictimAddressList from '@/components/features/Admin/victims/VictimAddressList';

/** 多地址靶机的地址选择窗口,每条地址带复制按钮。 */
export default function VictimAddressDialog({ victim, onClose, translationKey = 'admin.victims' }) {
  const { t } = useTranslation();
  if (!victim) return null;

  return (
    <Modal
      isOpen={!!victim}
      onClose={onClose}
      title={t(`${translationKey}.addressDialog.title`, { id: victim.id })}
      size="md"
    >
      <div className="space-y-3">
        <p className="text-xs text-neutral-500 font-mono">{t(`${translationKey}.addressDialog.hint`)}</p>
        <VictimAddressList addresses={victim.remote || []} translationKey={translationKey} />
      </div>
    </Modal>
  );
}
