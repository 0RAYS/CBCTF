import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from '@/utils/toast';
import { downloadBlobResponse } from '@/utils/fileDownload';
import { copyableAddress } from '@/utils/address';
import TrafficGraphDialog from '@/components/features/Admin/traffic/TrafficGraphDialog';
import { VictimFilters } from '@/components/features/Admin/victims/VictimFilters';
import { VictimStats } from '@/components/features/Admin/victims/VictimStats';
import { VictimTable } from '@/components/features/Admin/victims/VictimTable';
import VictimStopDialog from '@/components/features/Admin/victims/VictimStopDialog';
import VictimLogDialog from '@/components/features/Admin/victims/VictimLogDialog';
import VictimStatusBadge from '@/components/features/Admin/victims/VictimStatusBadge';
import VictimDetailDialog from '@/components/features/Admin/victims/VictimDetailDialog';
import VictimAddressDialog from '@/components/features/Admin/victims/VictimAddressDialog';
import useVictimList from '@/components/features/Admin/victims/useVictimList';
import { isVictimStoppable } from '@/components/features/Admin/victims/victimPayload';
import useBatchAction from '@/components/features/Admin/batch/useBatchAction.js';
import BatchResultPanel from '@/components/features/Admin/batch/BatchResultPanel.jsx';
import { remainingBatchIds } from '@/components/features/Admin/batch/batchModel.js';

export default function VictimInventory({ scope, renderQuickActions }) {
  const { t, i18n } = useTranslation();
  const list = useVictimList(scope);
  const [stopOpen, setStopOpen] = useState(false);
  const [trafficVictim, setTrafficVictim] = useState(null);
  const [logVictim, setLogVictim] = useState(null);
  const [detailVictim, setDetailVictim] = useState(null);
  const [addressVictim, setAddressVictim] = useState(null);
  const { translationKey, contestId } = scope;
  const stopAction = useBatchAction(JSON.stringify([translationKey, contestId]));

  const copyAddress = async (victim) => {
    const addresses = victim.remote || [];
    if (addresses.length === 0) return;
    if (addresses.length > 1) {
      setAddressVictim(victim);
      return;
    }
    try {
      await navigator.clipboard.writeText(copyableAddress(addresses[0]));
      toast.success({ description: t(`${translationKey}.toast.addressCopied`) });
    } catch {
      toast.danger({ description: t(`${translationKey}.toast.addressCopyFailed`) });
    }
  };

  const stopSelected = async () => {
    if (!list.selectedContainers.length) {
      toast.warning({ description: t(`${translationKey}.toast.selectStopRequired`) });
      return;
    }
    const ids = [...list.selectedContainers];
    await stopAction.run(() => scope.stopVictims(ids), {
      successMessage: t(`${translationKey}.toast.taskDispatched`),
      failureMessage: t(`${translationKey}.toast.taskDispatchFailed`),
      onResult: (batch) => {
        list.setSelectedContainers((selected) =>
          batch ? remainingBatchIds(selected, batch) : selected.filter((id) => !ids.includes(id))
        );
        list.refresh();
        if (!batch || batch.status === 'success') setStopOpen(false);
      },
    });
  };

  const downloadTraffic = async (victim) => {
    try {
      const response = await scope.downloadTraffic(victim);
      if (response.headers?.['file'] === 'true') downloadBlobResponse(response, `traffic_${victim.id}.zip`);
    } catch (error) {
      toast.danger({ description: error.message || t('admin.contests.trafficGraph.toast.downloadFailed') });
    }
  };

  const formatTime = (value) =>
    value
      ? new Date(value).toLocaleString(i18n.language || 'en-US', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      : '-';
  const formatRemaining = (remaining) => {
    if (!remaining || remaining <= 0) return t(`${translationKey}.status.stopped`);
    return `${Math.floor(remaining / 3600)}h ${Math.floor((remaining % 3600) / 60)}m ${Math.floor(remaining % 60)}s`;
  };
  const getContainerStatusStyle = (remaining) =>
    !remaining || remaining <= 0
      ? 'text-red-400 bg-red-400/10 border-red-400/30'
      : 'text-green-400 bg-green-400/10 border-green-400/30';

  return (
    <div className="w-full mx-auto space-y-6">
      <VictimStats stats={list.stats} t={t} translationKey={translationKey} contestId={contestId} />
      <BatchResultPanel result={stopAction.result} error={stopAction.error} queued />
      {renderQuickActions?.(list.refresh)}
      <VictimFilters
        scope={scope}
        filters={list.filters}
        onFilterChange={list.onFilterChange}
        onResetFilters={list.onResetFilters}
      />
      <VictimTable
        {...list}
        t={t}
        translationKey={translationKey}
        contestId={contestId}
        onRefreshIntervalChange={list.setRefreshInterval}
        onRefresh={list.refresh}
        onOpenStopModal={() => setStopOpen(true)}
        onViewTrafficGraph={setTrafficVictim}
        onDownloadTraffic={downloadTraffic}
        onViewLogs={setLogVictim}
        onOpenDetail={setDetailVictim}
        onCopyAddress={copyAddress}
        isVictimStoppable={isVictimStoppable}
        formatTime={formatTime}
        formatRemaining={formatRemaining}
        getContainerStatusStyle={getContainerStatusStyle}
        VictimStatusBadge={VictimStatusBadge}
      />
      <VictimStopDialog
        t={t}
        isOpen={stopOpen}
        onClose={() => {
          if (!stopAction.pending) setStopOpen(false);
        }}
        pending={stopAction.pending}
        batchResult={stopAction.result}
        error={stopAction.error}
        onConfirm={stopSelected}
        selectedCount={list.selectedContainers.length}
        translationKey={translationKey}
        contestId={contestId}
      />
      <TrafficGraphDialog
        isOpen={!!trafficVictim}
        onClose={() => setTrafficVictim(null)}
        container={trafficVictim}
        contestId={contestId}
        teamId={trafficVictim?.team_id}
        fetchTraffic={scope.fetchTraffic}
      />
      <VictimLogDialog
        victim={logVictim}
        onClose={() => setLogVictim(null)}
        loadPods={scope.loadPods}
        loadLogs={scope.loadLogs}
        translationKey={translationKey}
      />
      <VictimDetailDialog victim={detailVictim} onClose={() => setDetailVictim(null)} translationKey={translationKey} />
      <VictimAddressDialog
        victim={addressVictim}
        onClose={() => setAddressVictim(null)}
        translationKey={translationKey}
      />
    </div>
  );
}
