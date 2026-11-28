import {
  IconBan,
  IconCopy,
  IconDownload,
  IconFileText,
  IconGraph,
  IconRefresh,
  IconTable,
  IconTrash,
} from '@tabler/icons-react';
import { motion } from 'motion/react';
import { Button, Card, EmptyState, Pagination } from '@/components/common';
import AutoRefreshControl from '@/components/common/AutoRefreshControl';
import Loading from '@/components/common/Loading';
import useContextMenu from '@/components/common/useContextMenu';
import RowActions from '@/components/common/RowActions';
import TruncatedText from '@/components/common/TruncatedText';
import { CHECKBOX_INPUT_CLASS } from '@/components/common/Checkbox';
import { VICTIM_MODES, victimMode, victimModeStyle } from '@/components/features/Admin/victims/victimMode';

const CHECKBOX_WIDTH = 48;
const ACTIONS_WIDTH = 176;
const INTERACTIVE_SELECTOR = 'button, a, input, select, textarea, label, [role="button"], [role="checkbox"]';

export function VictimTable({
  t,
  translationKey,
  contestId,
  containers,
  runningCount,
  totalCount,
  selectedContainers,
  refreshInterval,
  showDeleted,
  currentPage,
  pageSize,
  loading = false,
  onRefreshIntervalChange,
  onRefresh,
  onToggleShowDeleted,
  onOpenStopModal,
  onSelectAll,
  onContainerSelect,
  onPageChange,
  onViewTrafficGraph,
  onDownloadTraffic,
  onViewLogs,
  onOpenDetail,
  onCopyAddress,
  isVictimStoppable,
  formatTime,
  formatRemaining,
  getContainerStatusStyle,
  VictimStatusBadge,
}) {
  const stoppableCount = containers.filter(isVictimStoppable).length;
  const columnWidths = [80, ...(!contestId ? [100] : []), 180, 180, 180, 256, 176, 136, 136];
  const flexWidth = columnWidths.reduce((a, b) => a + b, 0);
  const tableWidth = flexWidth + CHECKBOX_WIDTH + ACTIONS_WIDTH;
  const getRowActions = (container) => [
    {
      key: 'graph',
      inline: true,
      label: t('admin.contests.teamDetail.traffic.actions.viewTraffic'),
      icon: <IconGraph size={18} />,
      onClick: () => onViewTrafficGraph(container),
    },
    {
      key: 'download',
      inline: true,
      label: t('admin.contests.teamDetail.traffic.actions.downloadTraffic'),
      icon: <IconDownload size={18} />,
      onClick: () => onDownloadTraffic(container),
    },
    {
      key: 'logs',
      inline: true,
      label: t(`${translationKey}.logs.viewLogs`),
      icon: <IconFileText size={18} />,
      hidden: !['pending', 'running', 'terminating'].includes(container.status),
      onClick: () => onViewLogs(container),
    },
    {
      key: 'copyAddress',
      label: t(`${translationKey}.actions.copyAddress`),
      icon: <IconCopy size={18} />,
      hidden: !(container.remote || []).length,
      onClick: () => onCopyAddress(container),
    },
  ];
  const contextMenu = useContextMenu(containers, getRowActions);

  const toolbar = (
    <div className="flex flex-wrap gap-2 items-center">
      <AutoRefreshControl value={refreshInterval} onChange={onRefreshIntervalChange} />
      <Button variant="ghost" size="sm" icon={<IconRefresh size={14} />} onClick={onRefresh}>
        {t('common.refresh')}
      </Button>
      <Button
        variant={showDeleted ? 'danger' : 'ghost'}
        size="sm"
        icon={<IconTrash size={14} />}
        onClick={onToggleShowDeleted}
      >
        {t(`${translationKey}.showDeleted`)}
      </Button>
      {selectedContainers.length > 0 && (
        <Button variant="danger" size="sm" icon={<IconBan size={14} />} onClick={onOpenStopModal}>
          {t(`${translationKey}.table.stopButton`)} ({selectedContainers.length})
        </Button>
      )}
    </div>
  );

  return (
    <>
      {!contestId && toolbar}
      <Card variant="default" padding="none" className="overflow-hidden">
        <div className={`p-4 bg-black/20 border-b border-neutral-300/30 ${contestId ? 'space-y-4' : ''}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <IconTable size={20} className="text-neutral-400" />
              <h3 className="text-lg font-mono text-neutral-50">{t(`${translationKey}.table.title`)}</h3>
              <span className="text-sm font-mono text-neutral-400">
                {t(`${translationKey}.table.total`, { count: runningCount })}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              {VICTIM_MODES.map((mode) => (
                <span key={mode} className="flex items-center gap-2 text-xs font-mono text-neutral-400">
                  <span className={`w-2 h-2 rounded-full ${victimModeStyle({ mode }).dot}`} />
                  {t(`${translationKey}.mode.${mode}`)}
                </span>
              ))}
            </div>
          </div>
          {contestId && toolbar}
        </div>

        {contextMenu.menu}
        <div className="table-scroll">
          <table className="table-adaptive" style={{ '--table-min-width': `${tableWidth}px` }}>
            <colgroup>
              <col style={{ width: CHECKBOX_WIDTH }} />
              {columnWidths.map((width, index) => (
                <col key={index} style={{ width: `${((width / flexWidth) * 100).toFixed(4)}%` }} />
              ))}
              <col style={{ width: ACTIONS_WIDTH }} />
            </colgroup>
            <thead>
              <tr className="bg-black/40">
                <th className="p-4 text-left text-neutral-400 font-mono">
                  <input
                    type="checkbox"
                    checked={stoppableCount > 0 && selectedContainers.length === stoppableCount}
                    onChange={onSelectAll}
                    className={CHECKBOX_INPUT_CLASS}
                    aria-label={t('common.selectAll')}
                  />
                </th>
                <TableHeader>{t(`${translationKey}.table.columns.id`)}</TableHeader>
                {!contestId && <TableHeader>{t(`${translationKey}.table.columns.contest`)}</TableHeader>}
                <TableHeader>{t(`${translationKey}.table.columns.challenge`)}</TableHeader>
                <TableHeader>{t(`${translationKey}.table.columns.team`)}</TableHeader>
                <TableHeader>{t(`${translationKey}.table.columns.user`)}</TableHeader>
                <TableHeader>{t(`${translationKey}.table.columns.remote`)}</TableHeader>
                <TableHeader>{t(`${translationKey}.table.columns.startTime`)}</TableHeader>
                <TableHeader>{t(`${translationKey}.table.columns.status`)}</TableHeader>
                <TableHeader>{t(`${translationKey}.table.columns.remaining`)}</TableHeader>
                <TableHeader>{t('admin.contests.teamDetail.traffic.columns.actions')}</TableHeader>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={contestId ? 10 : 11}>
                    <Loading compact />
                  </td>
                </tr>
              ) : containers.length === 0 ? (
                <tr>
                  <td colSpan={contestId ? 10 : 11}>
                    <EmptyState title={t(`${translationKey}.table.empty`)} />
                  </td>
                </tr>
              ) : (
                containers.map((container, index) => (
                  <motion.tr
                    key={container.id}
                    {...contextMenu.getRowProps(container)}
                    className="border-t border-neutral-300/10 hover:bg-black/40 transition-colors focus-visible:outline focus-visible:outline-geek-400 focus-visible:-outline-offset-2 cursor-pointer"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.02 }}
                    whileHover={contestId ? { backgroundColor: 'rgba(0, 0, 0, 0.5)' } : undefined}
                    onClick={(event) => {
                      if (event.defaultPrevented || event.target.closest(INTERACTIVE_SELECTOR)) return;
                      onOpenDetail(container);
                    }}
                  >
                    <td className="p-4 text-neutral-300 font-mono">
                      <input
                        type="checkbox"
                        checked={selectedContainers.includes(container.id)}
                        disabled={!isVictimStoppable(container)}
                        onChange={() => onContainerSelect(container.id)}
                        className={CHECKBOX_INPUT_CLASS}
                        aria-label={t(`${translationKey}.table.selectContainer`, {
                          id: container.id,
                          defaultValue: String(container.id),
                        })}
                      />
                    </td>
                    <TableCell>{container.id}</TableCell>
                    {!contestId && (
                      <TableCell>
                        <TruncatedText className="px-2 py-0.5 rounded border border-geek-400/30 text-geek-400 text-xs">
                          {container.contest_id ?? '-'}
                        </TruncatedText>
                      </TableCell>
                    )}
                    <TableCell>
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${victimModeStyle(container).dot}`}
                          title={t(`${translationKey}.mode.${victimMode(container)}`)}
                        />
                        <TruncatedText>{container.challenge}</TruncatedText>
                      </div>
                    </TableCell>
                    <TableCell>{container.team}</TableCell>
                    <TableCell>{container.user}</TableCell>
                    <td className="p-4 text-neutral-300 font-mono">
                      {container.remote && container.remote.length > 0 ? (
                        <div className="max-h-32 space-y-1 overflow-y-auto">
                          {container.remote.map((addr, remoteIndex) => (
                            <div
                              key={remoteIndex}
                              className="text-xs bg-black/30 text-geek-400 px-2 py-1 rounded border border-geek-400/30"
                            >
                              <TruncatedText>{addr}</TruncatedText>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-neutral-400">-</span>
                      )}
                    </td>
                    <TableCell>{formatTime(container.start)}</TableCell>
                    <td className="p-4 whitespace-nowrap">
                      <VictimStatusBadge status={container.status} t={t} translationKey={translationKey} />
                    </td>
                    <td className="p-4 text-neutral-300 font-mono whitespace-nowrap">
                      <TruncatedText
                        className={`px-2 py-1 rounded-md text-xs font-mono border ${getContainerStatusStyle(container.remaining)}`}
                      >
                        {formatRemaining(container.remaining)}
                      </TruncatedText>
                    </td>
                    <td className="p-4 min-w-44">
                      <RowActions actions={getRowActions(container)} />
                    </td>
                  </motion.tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalCount > 0 && (
          <div className="p-4 border-t border-neutral-300/30 bg-black/20 flex justify-center">
            <Pagination
              total={Math.ceil(totalCount / pageSize)}
              current={currentPage}
              onChange={onPageChange}
              showTotal
              totalItems={totalCount}
            />
          </div>
        )}
      </Card>
    </>
  );
}

function TableHeader({ children }) {
  return (
    <th className="p-4 text-left text-neutral-400 font-mono">
      <TruncatedText>{children}</TruncatedText>
    </th>
  );
}

function TableCell({ children }) {
  return (
    <td className="p-4 text-neutral-300 font-mono">
      {typeof children === 'string' || typeof children === 'number' ? (
        <TruncatedText>{children}</TruncatedText>
      ) : (
        children
      )}
    </td>
  );
}
