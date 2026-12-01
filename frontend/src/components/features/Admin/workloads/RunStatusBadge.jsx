import { RUN_STATUS_COLORS } from '@/components/features/Admin/workloads/runStatus';

export default function RunStatusBadge({ status, label }) {
  const color = RUN_STATUS_COLORS[status] ?? RUN_STATUS_COLORS.stopped;
  return (
    <span className={`inline-block px-2 py-0.5 rounded border text-xs font-mono ${color.chip}`}>{label ?? status}</span>
  );
}
