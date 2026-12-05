import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { IconEdit, IconPlayerPlay } from '@tabler/icons-react';
import { Button, Input, List, Modal, Pagination, Spinner } from '@/components/common';
import Checkbox from '@/components/common/Checkbox';
import ConfirmModal from '@/components/common/ConfirmModal';
import { getCronJobList, runCronJob, updateCronJob } from '@/api/admin/cronjob';
import { toast } from '@/utils/toast';
import { useRequestScope } from '@/hooks';
import { useTranslation } from 'react-i18next';
import { startVisiblePolling } from '@/utils/visiblePolling.js';

const PAGE_SIZE = 20;

const DEFAULT_FORM = {
  hours: '0',
  minutes: '0',
  seconds: '0',
  run_on_start: false,
};

function splitDuration(durationSeconds) {
  const totalSeconds = Math.max(1, Math.floor(durationSeconds));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    hours: String(hours),
    minutes: String(minutes),
    seconds: String(seconds),
  };
}

function formatDuration(durationSeconds, t) {
  const totalSeconds = Math.max(1, Math.floor(durationSeconds));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const parts = [];
  if (hours > 0) parts.push(t('admin.cronjobs.duration.hours', { count: hours }));
  if (minutes > 0) parts.push(t('admin.cronjobs.duration.minutes', { count: minutes }));
  if (seconds > 0 || parts.length === 0) parts.push(t('admin.cronjobs.duration.seconds', { count: seconds }));
  return parts.join(' ');
}

function buildDurationSeconds(form) {
  const hours = Math.max(0, Number(form.hours) || 0);
  const minutes = Math.max(0, Number(form.minutes) || 0);
  const seconds = Math.max(0, Number(form.seconds) || 0);
  const total = hours * 3600 + minutes * 60 + seconds;
  return Math.max(1, total);
}

function getLatestRunTime(successLast, failureLast) {
  const successTime = successLast ? new Date(successLast) : null;
  const failureTime = failureLast ? new Date(failureLast) : null;
  const successTs = successTime && !Number.isNaN(successTime.getTime()) ? successTime.getTime() : null;
  const failureTs = failureTime && !Number.isNaN(failureTime.getTime()) ? failureTime.getTime() : null;

  if (successTs === null && failureTs === null) return null;
  if (successTs === null) return failureTime;
  if (failureTs === null) return successTime;
  return successTs >= failureTs ? successTime : failureTime;
}

function CronJobs() {
  const { t } = useTranslation();
  const [currentPage, setCurrentPage] = useState(1);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedCronJob, setSelectedCronJob] = useState(null);
  const [runTarget, setRunTarget] = useState(null);
  const [form, setForm] = useState(DEFAULT_FORM);
  const pending = useRef(false);
  const listScope = useRequestScope();
  const submitScope = useRequestScope();
  const runScope = useRequestScope();

  // The rows carry the request they belong to, so a newer request reads as
  // loading without a state update of its own.
  const [listResult, setListResult] = useState({ page: null, cronJobs: [], count: 0 });
  const cronJobs = listResult.cronJobs;
  const totalCount = listResult.count;
  const loading = listResult.page !== currentPage;

  const fetchCronJobs = (page = currentPage, { silent = false } = {}) => {
    // 轮询不抢占同一页正在进行的请求,翻页请求则取代更早的响应。
    if (silent && pending.current) return;
    const id = listScope.begin();
    pending.current = true;
    return getCronJobList({
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE,
    })
      .then((response) => {
        if (!listScope.isCurrent(id)) return;
        if (response.code === 200) {
          setListResult((previous) => ({
            ...previous,
            cronJobs: response.data.cronjobs || [],
            count: response.data.count || 0,
          }));
        }
      })
      .catch((error) => {
        if (!listScope.isCurrent(id)) return;
        toast.danger({
          description: error.message || t('admin.cronjobs.toast.fetchListFailed'),
        });
      })
      .finally(() => {
        if (listScope.isCurrent(id)) {
          pending.current = false;
          if (!silent) setListResult((previous) => ({ ...previous, page }));
        }
      });
  };

  const loadCronJobs = useEffectEvent((page, options) => fetchCronJobs(page, options));

  useEffect(() => {
    loadCronJobs(currentPage);
  }, [currentPage]);

  const hasRunningJob = cronJobs.some((cronJob) => cronJob.running);

  useEffect(() => {
    if (!hasRunningJob) return undefined;
    return startVisiblePolling(() => loadCronJobs(currentPage, { silent: true }), 2000);
  }, [hasRunningJob, currentPage]);

  const openEditModal = (cronJob) => {
    setSelectedCronJob(cronJob);
    setForm({
      ...splitDuration(cronJob.schedule),
      run_on_start: cronJob.run_on_start,
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async () => {
    const request = submitScope.begin();
    try {
      if (selectedCronJob) {
        const durationSeconds = buildDurationSeconds(form);
        const currentSeconds = selectedCronJob.schedule;
        const payload = {};
        if (durationSeconds !== currentSeconds) payload.schedule = durationSeconds;
        if (form.run_on_start !== selectedCronJob.run_on_start) payload.run_on_start = form.run_on_start;
        if (Object.keys(payload).length === 0) {
          setIsModalOpen(false);
          return;
        }
        const response = await updateCronJob(selectedCronJob.id, payload);
        if (!submitScope.isCurrent(request)) return;
        if (response.code === 200) {
          toast.success({
            description: t('admin.cronjobs.toast.updateSuccess'),
          });
        }
      }
      setIsModalOpen(false);
      setListResult((previous) => ({ ...previous, page: null }));
      fetchCronJobs(currentPage);
    } catch (error) {
      if (!submitScope.isCurrent(request)) return;
      toast.danger({
        description: error.message || t('admin.cronjobs.toast.updateFailed'),
      });
    }
  };

  const handleRunNow = async () => {
    if (!runTarget) return;
    const target = runTarget;
    setRunTarget(null);
    const request = runScope.begin();
    try {
      const response = await runCronJob(target.id);
      if (!runScope.isCurrent(request)) return;
      if (response.code === 200) {
        toast.success({
          description: t('admin.cronjobs.toast.runSuccess'),
        });
        fetchCronJobs(currentPage, { silent: true });
      }
    } catch (error) {
      if (!runScope.isCurrent(request)) return;
      toast.danger({
        description: error.message || t('admin.cronjobs.toast.runFailed'),
      });
    }
  };

  const formatDateTime = (value) => {
    if (!value) return t('common.notAvailable');
    const date = new Date(value);
    if (Number.isNaN(date.getTime()) || date.getUTCFullYear() <= 1) return t('common.notAvailable');
    return date.toLocaleString();
  };

  const getNextRun = (durationNs, successLast, failureLast) => {
    if (!durationNs) return null;
    const latestRun = getLatestRunTime(successLast, failureLast);
    const base = latestRun || new Date();
    if (Number.isNaN(base.getTime())) return null;
    return new Date(base.getTime() + durationNs * 1000);
  };

  const columns = [
    { key: 'id', label: t('admin.cronjobs.columns.id'), width: '4%' },
    { key: 'name', label: t('admin.cronjobs.columns.name'), width: '14%' },
    {
      key: 'description',
      label: t('admin.cronjobs.columns.description'),
      width: '15%',
    },
    {
      key: 'schedule',
      label: t('admin.cronjobs.columns.schedule'),
      width: '14%',
    },
    {
      key: 'runOnStart',
      label: t('admin.cronjobs.columns.runOnStart'),
      width: '10%',
    },
    {
      key: 'successCount',
      label: t('admin.cronjobs.columns.successCount'),
      width: '10%',
    },
    {
      key: 'failureCount',
      label: t('admin.cronjobs.columns.failureCount'),
      width: '10%',
    },
    {
      key: 'successLast',
      label: t('admin.cronjobs.columns.successLast'),
      width: '13%',
    },
    {
      key: 'failureLast',
      label: t('admin.cronjobs.columns.failureLast'),
      width: '13%',
    },
    { key: 'next', label: t('admin.cronjobs.columns.next'), width: '13%' },
  ];

  const renderCell = (cronJob, column) => {
    switch (column.key) {
      case 'id':
        return <span className="text-neutral-50 font-medium">#{cronJob.id}</span>;
      case 'name':
        return (
          <span className="flex items-center gap-2 text-neutral-50 font-medium">
            {cronJob.name}
            {cronJob.running && (
              <span className="flex items-center gap-1 text-geek-400 text-xs">
                <Spinner size="xs" />
                {t('admin.cronjobs.actions.running')}
              </span>
            )}
          </span>
        );
      case 'description':
        return <span className="text-neutral-300 text-sm">{cronJob.description || t('common.none')}</span>;
      case 'schedule':
        return <span className="text-neutral-300 font-mono text-sm">{formatDuration(cronJob.schedule, t)}</span>;
      case 'runOnStart':
        return (
          <span className={cronJob.run_on_start ? 'text-geek-400 text-sm' : 'text-neutral-400 text-sm'}>
            {t(cronJob.run_on_start ? 'common.yes' : 'common.no')}
          </span>
        );
      case 'successCount':
        return <span className="text-emerald-300 text-sm font-medium">{cronJob.success ?? 0}</span>;
      case 'failureCount':
        return <span className="text-rose-300 text-sm font-medium">{cronJob.failure ?? 0}</span>;
      case 'successLast':
        return <span className="text-neutral-300 text-sm">{formatDateTime(cronJob.success_last)}</span>;
      case 'failureLast':
        return <span className="text-neutral-300 text-sm">{formatDateTime(cronJob.failure_last)}</span>;
      case 'next': {
        const nextRun = getNextRun(cronJob.schedule, cronJob.success_last, cronJob.failure_last);
        return (
          <span className="text-neutral-300 text-sm">
            {nextRun ? formatDateTime(nextRun) : t('admin.cronjobs.time.unknown')}
          </span>
        );
      }
      default:
        return cronJob[column.key];
    }
  };

  const previewDurationNs = buildDurationSeconds(form);
  const previewNextRun = selectedCronJob
    ? getNextRun(previewDurationNs, selectedCronJob.success_last, selectedCronJob.failure_last)
    : null;

  return (
    <div className="w-full mx-auto">
      <List
        minWidth={1500}
        data={cronJobs}
        columns={columns}
        renderCell={renderCell}
        getRowActions={(cronJob) => [
          {
            key: 'run',
            label: t('admin.cronjobs.actions.runNow'),
            icon: <IconPlayerPlay size={18} />,
            disabled: cronJob.running,
            onClick: () => setRunTarget(cronJob),
          },
          {
            key: 'edit',
            label: t('common.edit'),
            icon: <IconEdit size={18} />,
            onClick: () => openEditModal(cronJob),
          },
        ]}
        onRowClick={openEditModal}
        loading={loading}
        empty={cronJobs.length === 0}
        emptyContent={t('admin.cronjobs.empty')}
      />

      {totalCount > PAGE_SIZE && (
        <div className="mt-6">
          <Pagination
            current={currentPage}
            total={Math.ceil(totalCount / PAGE_SIZE)}
            onChange={setCurrentPage}
            showTotal
            totalItems={totalCount}
            showJumpTo
          />
        </div>
      )}

      <ConfirmModal
        isOpen={runTarget !== null}
        onClose={() => setRunTarget(null)}
        onConfirm={handleRunNow}
        title={t('admin.cronjobs.modal.runTitle')}
        message={t('admin.cronjobs.modal.runMessage', { name: runTarget?.name || '' })}
        confirmText={t('admin.cronjobs.actions.runNow')}
      />

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={t('admin.cronjobs.modal.editTitle')}
        size="lg"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setIsModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" onClick={handleSubmit}>
              {t('common.save')}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-neutral-400">{t('admin.cronjobs.modal.editHint')}</p>
          <div>
            <label className="block text-neutral-300 text-sm font-medium mb-2">
              {t('admin.cronjobs.form.nameLabel')}
            </label>
            <Input type="text" value={selectedCronJob?.name || ''} fullWidth disabled />
          </div>
          <div>
            <label className="block text-neutral-300 text-sm font-medium mb-2">
              {t('admin.cronjobs.form.descriptionLabel')}
            </label>
            <Input type="text" value={selectedCronJob?.description || ''} fullWidth disabled />
          </div>
          <div>
            <label className="block text-neutral-300 text-sm font-medium mb-2">
              {t('admin.cronjobs.form.successCountLabel')}
            </label>
            <Input type="text" value={String(selectedCronJob?.success ?? 0)} fullWidth disabled />
          </div>
          <div>
            <label className="block text-neutral-300 text-sm font-medium mb-2">
              {t('admin.cronjobs.form.failureCountLabel')}
            </label>
            <Input type="text" value={String(selectedCronJob?.failure ?? 0)} fullWidth disabled />
          </div>
          <div>
            <label className="block text-neutral-300 text-sm font-medium mb-2">
              {t('admin.cronjobs.form.successLastLabel')}
            </label>
            <Input type="text" value={formatDateTime(selectedCronJob?.success_last)} fullWidth disabled />
          </div>
          <div>
            <label className="block text-neutral-300 text-sm font-medium mb-2">
              {t('admin.cronjobs.form.failureLastLabel')}
            </label>
            <Input type="text" value={formatDateTime(selectedCronJob?.failure_last)} fullWidth disabled />
          </div>
          <div>
            <label className="block text-neutral-300 text-sm font-medium mb-2">
              {t('admin.cronjobs.form.nextLabel')}
            </label>
            <Input
              type="text"
              value={previewNextRun ? formatDateTime(previewNextRun) : t('admin.cronjobs.time.unknown')}
              fullWidth
              disabled
            />
          </div>
          <div>
            <label className="block text-neutral-300 text-sm font-medium mb-2">
              {t('admin.cronjobs.form.scheduleLabel')}
            </label>
            <div className="grid grid-cols-3 gap-4">
              <Input
                type="number"
                min="0"
                value={form.hours}
                onChange={(e) => setForm((prev) => ({ ...prev, hours: e.target.value }))}
                placeholder={t('admin.cronjobs.form.hoursPlaceholder')}
                fullWidth
              />
              <Input
                type="number"
                min="0"
                value={form.minutes}
                onChange={(e) => setForm((prev) => ({ ...prev, minutes: e.target.value }))}
                placeholder={t('admin.cronjobs.form.minutesPlaceholder')}
                fullWidth
              />
              <Input
                type="number"
                min="0"
                value={form.seconds}
                onChange={(e) => setForm((prev) => ({ ...prev, seconds: e.target.value }))}
                placeholder={t('admin.cronjobs.form.secondsPlaceholder')}
                fullWidth
              />
            </div>
          </div>
          <div>
            <label className="block text-neutral-300 text-sm font-medium mb-2">
              {t('admin.cronjobs.form.durationPreviewLabel')}
            </label>
            <Input type="text" value={formatDuration(previewDurationNs, t)} fullWidth disabled />
          </div>
          <div className="space-y-2">
            <Checkbox
              checked={form.run_on_start}
              onChange={(e) => setForm((prev) => ({ ...prev, run_on_start: e.target.checked }))}
              label={t('admin.cronjobs.form.runOnStartLabel')}
              aria-describedby="cronjob-run-on-start-hint"
            />
            <p id="cronjob-run-on-start-hint" className="text-sm text-neutral-400">
              {t('admin.cronjobs.form.runOnStartHint')}
            </p>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default CronJobs;
