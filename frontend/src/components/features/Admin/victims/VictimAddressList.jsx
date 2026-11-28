import { IconCheck, IconClipboard } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import Button from '@/components/common/Button';
import { useCopyToClipboard } from '@/hooks';
import { copyableAddress } from '@/utils/address';

/** 靶机访问地址列表，每条地址带一个复制按钮,复制的是 ip:port。 */
export default function VictimAddressList({ addresses = [], translationKey = 'admin.victims' }) {
  const { t } = useTranslation();
  const { copied, copy } = useCopyToClipboard();

  if (addresses.length === 0) {
    return <p className="text-neutral-500 text-sm">{t(`${translationKey}.detail.noAddress`)}</p>;
  }

  return (
    <div className="space-y-1">
      {addresses.map((address, index) => (
        <div key={`${address}-${index}`} className="flex items-center justify-between gap-2 bg-neutral-900">
          <button
            type="button"
            className="min-w-0 text-left font-mono text-neutral-50 text-sm cursor-pointer [overflow-wrap:anywhere]"
            onClick={() => copy(copyableAddress(address), address)}
            aria-label={`${t('common.copy')} ${address}`}
          >
            {address}
          </button>
          <Button
            variant="ghost"
            size="icon"
            className="shrink-0 !text-neutral-400 hover:!text-geek-400"
            onClick={() => copy(copyableAddress(address), address)}
            aria-label={`${t('common.copy')} ${address}`}
          >
            {copied[address] ? <IconCheck size={16} /> : <IconClipboard size={16} />}
          </Button>
        </div>
      ))}
    </div>
  );
}
