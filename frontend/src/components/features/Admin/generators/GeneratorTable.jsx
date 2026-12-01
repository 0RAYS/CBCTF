import { motion } from 'motion/react';
import { IconBan, IconFileText, IconPlayerPlay, IconRefresh, IconTable, IconTrash } from '@tabler/icons-react';
import { Button, Card, EmptyState, Pagination } from '@/components/common';
import AutoRefreshControl from '@/components/common/AutoRefreshControl';
import Loading from '@/components/common/Loading';
import useContextMenu from '@/components/common/useContextMenu';
import RowActions from '@/components/common/RowActions';
import TruncatedText from '@/components/common/TruncatedText';
import { CHECKBOX_INPUT_CLASS } from '@/components/common/Checkbox';
import RunStatusBadge from '@/components/features/Admin/workloads/RunStatusBadge';
import { RUN_STATUS_COLORS, RUNNING_STATUSES } from '@/components/features/Admin/workloads/runStatus';
import { isGeneratorStoppable, GENERATOR_PAGE_SIZE } from '@/components/features/Admin/generators/generatorUtils.js';

const CHECKBOX_WIDTH = 48;
const ACTIONS_WIDTH = 88;
const COLUMN_WIDTHS = [80, 200, 256, 112, 176, 96, 184, 96, 184, 128];
const FLEX_WIDTH = COLUMN_WIDTHS.reduce((a, b) => a + b, 0);
const TABLE_WIDTH = FLEX_WIDTH + CHECKBOX_WIDTH + ACTIONS_WIDTH;
const INTERACTIVE_SELECTOR = 'button, a, input, select, textarea, label, [role="button"], [role="checkbox"]';

const COLUMNS = [
  'id',
  'name',
  'image',
  'contestId',
  'challengeId',
  'success',
  'successLast',
  'failure',
  'failureLast',
  'status',
  'actions',
];

const formatTime = (timestamp) => (timestamp ? new Date(timestamp).toLocaleString() : '—');

export default function GeneratorTable({ session, contestId, onViewLogs, onOpenDetail, text, t }) {
  const { generators, totalCount, currentPage, selectedIds, loading, refreshInterval, showDeleted } = session;
  const stoppable = generators.filter(isGeneratorStoppable);
  const getRowActions = (generator) => [
    {
      key: 'logs',
      inline: true,
      label: text('logs.viewLogs'),
      icon: <IconFileText size={18} />,
      hidden: !['pending', 'running', 'terminating'].includes(generator.status),
      onClick: () => onViewLogs(generator),
    },
  ];
  const contextMenu = useContextMenu(generators, getRowActions, loading);

  const toolbar = (
    <div className="flex flex-wrap gap-2 items-center">
      <AutoRefreshControl value={refreshInterval} onChange={session.setRefreshInterval} />
      <Button variant="ghost" size="sm" onClick={session.refresh} icon={<IconRefresh size={14} />}>
        {t('common.refresh')}
      </Button>
      <Button variant="primary" size="sm" onClick={session.openStart} icon={<IconPlayerPlay size={14} />}>
        {text('startButton')}
      </Button>
      <Button
        variant={showDeleted ? 'danger' : 'ghost'}
        size="sm"
        onClick={session.toggleShowDeleted}
        icon={<IconTrash size={14} />}
      >
        {text('showDeleted')}
      </Button>
      {selectedIds.length > 0 && (
        <Button
          variant="danger"
          size="sm"
          onClick={session.stop}
          disabled={Boolean(session.pendingOperation)}
          loading={session.pendingOperation === 'stop'}
          icon={<IconBan size={14} />}
        >
          {text('stopButton')} ({selectedIds.length})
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
              <h3 className="text-lg font-mono text-neutral-50">{text('table.title')}</h3>
              <span className="text-sm font-mono text-neutral-400">{text('table.total', { count: totalCount })}</span>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              {RUNNING_STATUSES.map((status) => (
                <span key={status} className="flex items-center gap-2 text-xs font-mono text-neutral-400">
                  <span className={`w-2 h-2 rounded-full ${RUN_STATUS_COLORS[status].dot}`} />
                  {text(`status.${status}`)}
                </span>
              ))}
            </div>
          </div>
          {contestId && toolbar}
        </div>

        {contextMenu.menu}
        <div className="table-scroll">
          <table
            className="table-adaptive text-sm text-neutral-300"
            style={{ '--table-min-width': `${TABLE_WIDTH}px` }}
          >
            <colgroup>
              <col style={{ width: CHECKBOX_WIDTH }} />
              {COLUMN_WIDTHS.map((width, index) => (
                <col key={index} style={{ width: `${((width / FLEX_WIDTH) * 100).toFixed(4)}%` }} />
              ))}
              <col style={{ width: ACTIONS_WIDTH }} />
            </colgroup>
            <thead>
              <tr className="bg-black/40">
                <th className="p-4 text-left font-mono" scope="col">
                  <input
                    type="checkbox"
                    className={CHECKBOX_INPUT_CLASS}
                    aria-label={text('stopButton')}
                    checked={stoppable.length > 0 && stoppable.every((generator) => selectedIds.includes(generator.id))}
                    onChange={session.toggleSelectAll}
                  />
                </th>
                {COLUMNS.map((column) => (
                  <th key={column} className="p-4 text-left font-mono" scope="col">
                    <TruncatedText>{text(`table.columns.${column}`)}</TruncatedText>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={COLUMNS.length + 1}>
                    <Loading compact />
                  </td>
                </tr>
              ) : generators.length === 0 ? (
                <tr>
                  <td colSpan={COLUMNS.length + 1}>
                    <EmptyState title={text('table.empty')} description={text('noGeneratorsDesc')} />
                  </td>
                </tr>
              ) : (
                generators.map((generator) => (
                  <motion.tr
                    key={generator.id}
                    {...contextMenu.getRowProps(generator)}
                    className="border-t border-neutral-300/10 hover:bg-black/40 transition-colors focus-visible:outline focus-visible:outline-geek-400 focus-visible:-outline-offset-2 cursor-pointer"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    onClick={(event) => {
                      if (event.defaultPrevented || event.target.closest(INTERACTIVE_SELECTOR)) return;
                      onOpenDetail(generator);
                    }}
                  >
                    <td className="p-4">
                      <input
                        type="checkbox"
                        className={CHECKBOX_INPUT_CLASS}
                        aria-label={`${text('stopButton')} ${generator.name}`}
                        checked={selectedIds.includes(generator.id)}
                        disabled={!isGeneratorStoppable(generator)}
                        onChange={() => session.toggleSelect(generator.id)}
                      />
                    </td>
                    <td className="p-4 font-mono text-xs text-neutral-500">
                      <TruncatedText>{generator.id}</TruncatedText>
                    </td>
                    <td className="p-4 font-mono text-xs text-neutral-200">
                      <TruncatedText>{generator.name}</TruncatedText>
                    </td>
                    <td className="p-4 font-mono text-xs text-neutral-400">
                      <span className="block max-w-64 truncate" title={generator.image}>
                        {generator.image || '—'}
                      </span>
                    </td>
                    <td className="p-4 text-neutral-400">
                      <TruncatedText>{generator.contest_id}</TruncatedText>
                    </td>
                    <td className="p-4 text-neutral-400">
                      <TruncatedText>{generator.challenge_name || generator.challenge_id}</TruncatedText>
                    </td>
                    <td className="p-4 text-green-400">
                      <TruncatedText>{generator.success ?? 0}</TruncatedText>
                    </td>
                    <td className="p-4 text-neutral-400 text-xs">
                      <TruncatedText>{formatTime(generator.success_last)}</TruncatedText>
                    </td>
                    <td className="p-4 text-red-400">
                      <TruncatedText>{generator.failure ?? 0}</TruncatedText>
                    </td>
                    <td className="p-4 text-neutral-400 text-xs">
                      <TruncatedText>{formatTime(generator.failure_last)}</TruncatedText>
                    </td>
                    <td className="p-4">
                      <RunStatusBadge
                        status={generator.status}
                        label={text(`status.${generator.status}`, generator.status)}
                      />
                    </td>
                    <td className="p-4">
                      <RowActions actions={getRowActions(generator)} />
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
              total={Math.ceil(totalCount / GENERATOR_PAGE_SIZE)}
              current={currentPage}
              onChange={session.changePage}
              showTotal
              totalItems={totalCount}
            />
          </div>
        )}
      </Card>
    </>
  );
}
