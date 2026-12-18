import { useTranslation } from 'react-i18next';
import { SERIES_ACCENT } from '@/components/features/Admin/traffic/trafficPresentation.js';
import { formatBytes } from '@/utils/format';

export default function TrafficBarList({ items = [], emptyText, maxItems = 6, valueFormatter }) {
  const { t } = useTranslation();
  if (!items.length) {
    return <p className="py-2 text-xs text-neutral-500">{emptyText || t('common.noData')}</p>;
  }
  const visible = items.slice(0, maxItems);
  const maxValue = Math.max(1, ...visible.map((item) => Number(item.value) || 0));
  return (
    <div className="grid gap-2.5" role="list">
      {visible.map((item, index) => {
        const value = Number(item.value) || 0;
        const ratio = Math.max(value > 0 ? 0.03 : 0, value / maxValue);
        const text = item.valueText ?? (valueFormatter ? valueFormatter(value, item) : formatBytes(value, 1));
        return (
          <div
            key={item.key ?? `${item.label}-${index}`}
            role="listitem"
            className="grid min-w-0 gap-1"
            title={item.title || `${item.label}: ${text}`}
          >
            <div className="flex min-w-0 items-baseline justify-between gap-2 text-xs">
              <span className="flex min-w-0 items-center gap-1.5 text-neutral-200">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 shrink-0 rounded-[2px]"
                  style={{ backgroundColor: item.color || SERIES_ACCENT }}
                />
                <span className="truncate font-mono">{item.label}</span>
              </span>
              <span className="shrink-0 font-mono tabular-nums text-neutral-100">{text}</span>
            </div>
            {item.sub ? <div className="truncate text-[11px] text-neutral-500">{item.sub}</div> : null}
            <div className="h-1.5 w-full overflow-hidden rounded-r bg-neutral-700/50" aria-hidden="true">
              <div
                className="h-full rounded-r transition-[width] duration-300"
                style={{ width: `${ratio * 100}%`, backgroundColor: item.color || SERIES_ACCENT }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
