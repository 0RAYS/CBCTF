import { useEffect, useEffectEvent, useMemo, useReducer, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import ImagesPullView from '@/components/features/Admin/images/ImagesPullView';
import { toast } from '@/utils/toast';
import { startVisiblePolling } from '@/utils/visiblePolling.js';
import useBatchAction from '@/components/features/Admin/batch/useBatchAction.js';
import { completedBatchIds } from '@/components/features/Admin/batch/batchModel.js';
import {
  buildTargetKey,
  buildTargets,
  selectableTargetKeys,
  normalizePayload,
  normalizeTargetImages,
  parseManualImages,
  parseTargetKey,
  completedImageTargetKeys,
  missingTargetKeys,
  normalizeImageLogs,
  selectedNodeNames,
  toggleDeselectedNode,
  updatableTargetKeys,
} from '@/components/features/Admin/images/imageModel';

const DETECT_POLL_INTERVAL = 2000;
// The detection run probes the nodes and compares the digests, so it needs the
// same budget as the task itself.
const DETECT_POLL_TIMEOUT = 9 * 60 * 1000;

const LOG_POLL_INTERVAL = 2000;
// A task reports its progress once it starts, so the page waits a moment
// before it stops watching a log that stayed empty.
const LOG_POLL_GRACE = 60 * 1000;

function ImagesPullManagement({ scope = 'contest', fetchImages, pullImages, detectImages, fetchLogs }) {
  const { t } = useTranslation();
  const action = useBatchAction(scope);
  const [nodes, setNodes] = useState([]);
  const [targetImages, setTargetImages] = useState([]);
  const [selectedTargetKeys, setSelectedTargetKeys] = useState([]);
  const [deselectedNodes, setDeselectedNodes] = useState([]);
  const [manualImagesText, setManualImagesText] = useState('');
  const [pullPolicy, setPullPolicy] = useState('IfNotPresent');
  const [detectedAt, setDetectedAt] = useState('');
  const [detecting, setDetecting] = useState(false);
  const [logs, setLogs] = useState({ detect: null, warmup: null });
  const [logPolling, setLogPolling] = useState(false);
  const [revision, refresh] = useReducer((value) => value + 1, 0);
  // The loaded images carry the revision they were fetched for, so a newer revision reads as loading.
  const [loadedRevision, setLoadedRevision] = useState(null);
  const loading = loadedRevision !== revision;
  const refreshTimer = useRef(null);
  const detectedAtRef = useRef('');
  const logPollRef = useRef({ running: false, since: 0 });

  const allImages = useMemo(() => normalizeTargetImages(undefined, nodes), [nodes]);
  const selectedNodes = useMemo(() => selectedNodeNames(nodes, deselectedNodes), [nodes, deselectedNodes]);
  const availableTargetKeys = useMemo(
    () => selectableTargetKeys(nodes, targetImages, pullPolicy),
    [nodes, targetImages, pullPolicy]
  );

  const loadImages = useEffectEvent(() => fetchImages());
  const loadLogs = useEffectEvent(async () => {
    if (!fetchLogs) return null;
    try {
      const response = await fetchLogs();
      if (response?.code !== 200) return null;
      const payload = normalizeImageLogs(response.data);
      setLogs(payload);
      return payload;
    } catch {
      return null;
    }
  });
  const reportFetchError = useEffectEvent((error) => {
    toast.danger({ description: error.message || t('admin.contests.imagesPull.toast.fetchFailed') });
  });
  const applyPayload = useEffectEvent((normalized) => {
    setNodes(normalized.nodes);
    setTargetImages(normalized.targetImages);
    setDetectedAt(normalized.detectedAt);
    detectedAtRef.current = normalized.detectedAt;
  });

  useEffect(() => {
    return () => {
      clearTimeout(refreshTimer.current);
    };
  }, []);

  useEffect(() => {
    let current = true;
    Promise.resolve().then(async () => {
      if (!current) return;
      loadLogs();
      try {
        const response = await loadImages();
        if (current && response.code === 200) {
          applyPayload(normalizePayload(response.data));
        }
      } catch (error) {
        if (current) reportFetchError(error);
      } finally {
        if (current) setLoadedRevision(revision);
      }
    });
    return () => {
      current = false;
    };
  }, [revision]);

  // The operations report their progress in the background, so the page
  // watches the log while a run is on its way.
  useEffect(() => {
    if (!logPolling) return undefined;
    const stop = startVisiblePolling(async () => {
      const payload = await loadLogs();
      if (!payload) return;
      const running = Boolean(payload.detect?.running || payload.warmup?.running);
      if (running) {
        logPollRef.current.running = true;
        return;
      }
      if (logPollRef.current.running || Date.now() - logPollRef.current.since > LOG_POLL_GRACE) {
        setLogPolling(false);
      }
    }, LOG_POLL_INTERVAL);
    return stop;
  }, [logPolling]);

  // Detection runs in the background, so the page waits for the new result.
  useEffect(() => {
    if (!detecting) return undefined;
    let cancelled = false;
    let busy = false;
    const deadline = Date.now() + DETECT_POLL_TIMEOUT;
    const stop = startVisiblePolling(async () => {
      if (cancelled || busy) return;
      if (Date.now() > deadline) {
        cancelled = true;
        setDetecting(false);
        return;
      }
      busy = true;
      try {
        const response = await loadImages();
        if (!cancelled && response?.code === 200) {
          const normalized = normalizePayload(response.data);
          if (normalized.detectedAt && normalized.detectedAt !== detectedAtRef.current) {
            applyPayload(normalized);
            setDetecting(false);
          }
        }
      } catch {
        // Keep polling until the deadline.
      } finally {
        busy = false;
      }
    }, DETECT_POLL_INTERVAL);
    return () => {
      cancelled = true;
      stop();
    };
  }, [detecting]);

  // A target that is no longer available leaves the selection before the render commits.
  const [seenAvailableTargetKeys, setSeenAvailableTargetKeys] = useState(availableTargetKeys);
  if (seenAvailableTargetKeys !== availableTargetKeys) {
    setSeenAvailableTargetKeys(availableTargetKeys);
    const availableSet = new Set(availableTargetKeys);
    setSelectedTargetKeys((prev) => prev.filter((key) => availableSet.has(key)));
  }

  const handleNodeToggle = (nodeName) => {
    setDeselectedNodes((prev) => toggleDeselectedNode(prev, nodeName));
  };

  const handleToggleAllNodes = () => {
    setDeselectedNodes(selectedNodes.length === nodes.length ? nodes.map((node) => node.node) : []);
  };

  const handleTargetToggle = (nodeName, imageName) => {
    const targetKey = buildTargetKey(nodeName, imageName);
    setSelectedTargetKeys((prev) =>
      prev.includes(targetKey) ? prev.filter((key) => key !== targetKey) : [...prev, targetKey]
    );
  };

  const handleToggleAllTargets = () => {
    if (availableTargetKeys.length > 0 && selectedTargetKeys.length === availableTargetKeys.length) {
      setSelectedTargetKeys([]);
    } else {
      setSelectedTargetKeys(availableTargetKeys);
    }
  };

  const handleSelectMissingTargets = () => {
    setSelectedTargetKeys(missingTargetKeys(nodes, targetImages));
  };

  const handleSelectUpdatableTargets = () => {
    const keys = updatableTargetKeys(nodes, targetImages);
    if (keys.length === 0) {
      toast.warning({ description: t('admin.contests.imagesPull.toast.noUpdatableImages') });
      return;
    }
    // An outdated copy is only replaced when the pull policy ignores the local tag.
    if (pullPolicy !== 'Always') {
      setPullPolicy('Always');
      toast.info({ description: t('admin.contests.imagesPull.toast.policySwitchedForUpdate') });
    }
    setSelectedTargetKeys(keys);
  };

  const handleClearTargets = () => {
    setSelectedTargetKeys([]);
  };

  const startLogPolling = () => {
    logPollRef.current = { running: false, since: Date.now() };
    setLogPolling(true);
  };

  const submitTargets = async (targets, emptyMessageKey, requireNodeSelection = false) => {
    if (requireNodeSelection && selectedNodes.length === 0) {
      toast.warning({ description: t('admin.contests.imagesPull.toast.nodeRequired') });
      return;
    }

    if (targets.length === 0) {
      toast.warning({ description: t(emptyMessageKey) });
      return;
    }

    await action.run(() => pullImages({ targets, pull_policy: pullPolicy }), {
      successMessage: t('admin.contests.imagesPull.toast.submitSuccess'),
      failureMessage: t('admin.contests.imagesPull.toast.pullFailed'),
      onResult: (batch) => {
        if (batch) {
          if (requireNodeSelection) {
            setDeselectedNodes((current) => Array.from(new Set([...current, ...completedBatchIds(batch)])));
          } else {
            const completed = new Set(completedImageTargetKeys(targets, batch));
            setSelectedTargetKeys((current) => current.filter((key) => !completed.has(key)));
          }
        }
        startLogPolling();
        refresh();
        clearTimeout(refreshTimer.current);
        refreshTimer.current = setTimeout(refresh, 2000);
      },
    });
  };

  const handlePullFromSelection = async () => {
    const targets = selectedTargetKeys.map(parseTargetKey);
    await submitTargets(targets, 'admin.contests.imagesPull.toast.selectRequired');
  };

  const handlePullFromManualInput = async () => {
    const manualImages = parseManualImages(manualImagesText);
    const targets = buildTargets(selectedNodes, manualImages).map((target) => ({
      ...target,
      manual: true,
    }));
    await submitTargets(targets, 'admin.contests.imagesPull.toast.manualRequired', true);
  };

  const handleDetect = async () => {
    if (!detectImages) return;
    await action.run(() => detectImages(), {
      successMessage: t('admin.contests.imagesPull.toast.detectQueued'),
      failureMessage: t('admin.contests.imagesPull.toast.detectFailed'),
      onResult: (batch) => {
        if (batch && batch.failed > 0) return;
        setDetecting(true);
        startLogPolling();
      },
    });
  };

  return (
    <div className="space-y-4">
      <ImagesPullView
        scope={scope}
        nodes={nodes}
        targetImages={targetImages}
        allImages={allImages}
        selectedTargetKeys={selectedTargetKeys}
        selectedNodes={selectedNodes}
        manualImagesText={manualImagesText}
        pullPolicy={pullPolicy}
        loading={loading}
        submitting={action.pending}
        detecting={detecting}
        detectedAt={detectedAt}
        logs={logs}
        onDetect={handleDetect}
        onTargetToggle={handleTargetToggle}
        onToggleAllTargets={handleToggleAllTargets}
        onSelectMissingTargets={handleSelectMissingTargets}
        onSelectUpdatableTargets={handleSelectUpdatableTargets}
        onClearTargets={handleClearTargets}
        onNodeToggle={handleNodeToggle}
        onToggleAllNodes={handleToggleAllNodes}
        onManualImagesChange={setManualImagesText}
        onPullPolicyChange={setPullPolicy}
        onPullFromSelection={handlePullFromSelection}
        onPullFromManualInput={handlePullFromManualInput}
        onRefresh={refresh}
      />
    </div>
  );
}

export default ImagesPullManagement;
