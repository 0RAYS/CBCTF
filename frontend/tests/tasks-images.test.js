import test from 'node:test';
import assert from 'node:assert/strict';
import {
    createTaskQuery,
    formatDateTime,
    formatPayload,
    livePollingDelay,
    normalizeTaskPayload,
    PAGE_SIZE,
    TASK_STATUSES,
    taskQueryParams,
    taskQueryReducer,
    taskRowKey,
    taskTimestamp,
} from '@/components/features/Admin/tasks/taskModel.js';
import {
    buildTargetKey,
    buildTargets,
    completedImageTargetKeys,
    hasImageTag,
    imageState,
    imageStatus,
    IMAGE_STATE_LATEST,
    IMAGE_STATE_MISSING,
    IMAGE_STATE_OUTDATED,
    IMAGE_STATE_PRESENT,
    IMAGE_STATE_UNREACHABLE,
    IMAGE_STATE_UNVERIFIED,
    missingTargetKeys,
    nodeImages,
    normalizeImageLogs,
    normalizeNodes,
    normalizePayload,
    normalizeTargetImages,
    parseManualImages,
    parseTargetKey,
    selectableTargetKeys,
    selectedNodeNames,
    statusCounts,
    toggleDeselectedNode,
    unconfirmedTargetKeys,
    updatableTargetKeys,
} from '@/components/features/Admin/images/imageModel.js';
import {
    formatLogDateTime,
    formatLogTime,
    normalizeRunLog,
    normalizeRunLogs,
    runLogByOperation,
} from '@/components/features/Admin/workloads/runLogModel.js';

test('partial warmup clears only submitted images on successfully queued nodes', () => {
    const targets = buildTargets(['node-a', 'node-b', 'node-c'], ['app:v1', 'sidecar:v1']);
    const completed = completedImageTargetKeys(targets, { items: [
        { id: 'node-a', status: 'success' },
        { id: 'node-b', status: 'failed' },
    ] });
    assert.deepEqual(completed, [buildTargetKey('node-a', 'app:v1'), buildTargetKey('node-a', 'sidecar:v1')]);
    assert.equal(completed.includes(buildTargetKey('node-a', 'new:v2')), false);
});

test('task queries retain independent pages and filters', () => {
  let history = createTaskQuery();
  let live = createTaskQuery();
  history = taskQueryReducer(history, { type: 'filter', key: 'status', value: 'failed' });
  history = taskQueryReducer(history, { type: 'page', page: 4 });
  live = taskQueryReducer(live, { type: 'filter', key: 'queue', value: 'critical' });
  live = taskQueryReducer(live, { type: 'page', page: 2 });
  assert.deepEqual(history, { page: 4, filters: { task_id: '', queue: '', status: 'failed' } });
  assert.deepEqual(live, { page: 2, filters: { task_id: '', queue: 'critical', status: '' } });
  assert.notStrictEqual(history.filters, live.filters);
});

test('filter changes atomically reset the page without mutating the previous query', () => {
  const previous = { page: 5, filters: { task_id: 'task', queue: 'default', status: 'active' } };
  const next = taskQueryReducer(previous, { type: 'filter', key: 'queue', value: 'critical' });
  assert.equal(next.page, 1);
  assert.deepEqual(next.filters, { task_id: 'task', queue: 'critical', status: 'active' });
  assert.equal(previous.page, 5);
  assert.equal(previous.filters.queue, 'default');
  assert.deepEqual(taskQueryReducer(next, { type: 'reset' }), createTaskQuery());
});

test('task request parameters preserve filters and convert pages to offsets', () => {
  const filters = { task_id: 'abc', queue: 'default', status: 'retry' };
  assert.deepEqual(taskQueryParams({ page: 3, filters }), { ...filters, limit: PAGE_SIZE, offset: 40 });
  assert.equal(taskQueryParams(createTaskQuery()).offset, 0);
});

test('task response normalization tolerates missing and malformed collections', () => {
  const empty = { rows: [], totalCount: 0, queues: [] };
  assert.deepEqual(normalizeTaskPayload(), empty);
  assert.deepEqual(normalizeTaskPayload({ tasks: {}, queues: null }), empty);
  const tasks = [{ task_id: 'abc' }];
  assert.deepEqual(normalizeTaskPayload({ tasks, count: 42, queues: ['default'] }), {
    rows: tasks,
    totalCount: 42,
    queues: ['default'],
  });
});

test('history and live expose their actual status sets', () => {
  assert.deepEqual(TASK_STATUSES.history, ['', 'success', 'failed']);
  assert.deepEqual(TASK_STATUSES.live, ['', 'active', 'pending', 'scheduled', 'retry', 'archived', 'completed']);
});

test('shared task table retains history timestamps and live fallback order', () => {
  const task = { processed_at: 'history', next_process_at: 'next', completed_at: 'done', last_failed_at: 'failed' };
  assert.equal(taskTimestamp(task, 'history'), 'history');
  assert.equal(taskTimestamp(task, 'live'), 'next');
  assert.equal(taskTimestamp({ ...task, next_process_at: '' }, 'live'), 'done');
  assert.equal(taskTimestamp({ last_failed_at: 'failed' }, 'live'), 'failed');
  assert.equal(taskTimestamp({ completed_at: 'done' }, 'history'), undefined);
});

test('task row keys distinguish attempts, queues, and delimiter-like IDs', () => {
  const task = { id: 1, task_id: 'abc', queue: 'default' };
  assert.notEqual(taskRowKey(task, 'history'), taskRowKey({ ...task, id: 2 }, 'history'));
  assert.equal(taskRowKey(task, 'live'), taskRowKey({ ...task, id: 2 }, 'live'));
  assert.notEqual(taskRowKey(task, 'live'), taskRowKey({ ...task, queue: 'critical' }, 'live'));
  assert.notEqual(
    taskRowKey({ queue: 'a-b', task_id: 'c' }, 'live'),
    taskRowKey({ queue: 'a', task_id: 'b-c' }, 'live')
  );
});

test('only the active live tab polls, using the existing seconds selector', () => {
  for (const seconds of [5, 10, 30, 60]) {
    assert.equal(livePollingDelay(true, seconds), seconds * 1000);
    assert.equal(livePollingDelay(false, seconds), null);
  }
  assert.equal(livePollingDelay(true, 0), null);
  assert.equal(livePollingDelay(true, -1), null);
});

test('task formatting retains empty, invalid, structured, and circular payload fallbacks', () => {
  assert.equal(formatDateTime(null, 'en'), '-');
  assert.equal(formatDateTime('not-a-date', 'zh-CN'), 'not-a-date');
  const value = '2026-01-02T03:04:05Z';
  for (const language of ['en', 'zh-CN']) {
    assert.equal(
      formatDateTime(value, language),
      new Date(value).toLocaleString(language, {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    );
  }
  for (const empty of [null, undefined, '']) assert.equal(formatPayload(empty), '-');
  assert.equal(formatPayload('raw'), 'raw');
  assert.equal(formatPayload({ team: 3 }), '{"team":3}');
  assert.equal(formatPayload(0), '0');
  const circular = {};
  circular.self = circular;
  assert.equal(formatPayload(circular), '[object Object]');
});

test('image reference detection preserves tags, registry ports, and digests', () => {
  assert.equal(hasImageTag(' alpine:3 '), true);
  assert.equal(hasImageTag('registry:5000/team/app:latest'), true);
  assert.equal(hasImageTag('registry:5000/team/app'), false);
  assert.equal(hasImageTag('team/app@sha256:abcd'), true);
  for (const empty of ['', null, undefined, 'alpine']) assert.equal(hasImageTag(empty), false);
});

test('node normalization keeps the states the platform reports and sorts the nodes', () => {
  const input = [
    { node: 'z', states: { 'b:2': 'latest', 'a:1': 'latest' } },
    null,
    { states: { 'ignored:1': 'latest' } },
    { node: 'a', states: null },
  ];
  assert.deepEqual(normalizeNodes(input), [
    { node: 'a', states: {} },
    { node: 'z', states: { 'a:1': 'latest', 'b:2': 'latest' } },
  ]);
  assert.deepEqual(normalizeNodes({}), []);
});

test('node states drop the values that are not states', () => {
  const nodes = normalizeNodes([
    { node: 'worker-a', states: { 'nginx:latest': 'outdated', 'php:latest': 'weird' } },
  ]);
  assert.deepEqual(nodes[0].states, { 'nginx:latest': 'outdated' });
});

test('canonical and digest image inventory from warmup is retained and does not appear missing', () => {
  const digest = `ghcr.io/0rays/cbctf-generator@sha256:${'a'.repeat(64)}`;
  const images = ['docker.io/library/nginx:latest', digest];
  const states = Object.fromEntries(images.map((image) => [image, 'latest']));
  const payload = normalizePayload({ nodes: [{ node: 'worker-a', states }], target_images: images });
  assert.deepEqual(payload.targetImages, images);
  assert.deepEqual(unconfirmedTargetKeys(payload.nodes, payload.targetImages), []);
});

test('image payloads support node arrays and explicit contest targets, including an empty target list', () => {
  const nodes = [
    { node: 'a', states: { 'a:1': 'latest' } },
    { node: 'b', states: { 'b:2': 'latest', 'a:1': 'latest' } },
  ];
  assert.deepEqual(normalizePayload({ nodes }), { nodes: normalizeNodes(nodes), targetImages: ['a:1', 'b:2'], detectedAt: '' });
  assert.deepEqual(normalizePayload({ nodes, target_images: [' c:3 ', 'c:3', 'untagged'] }).targetImages, ['c:3']);
  assert.deepEqual(normalizePayload({ nodes, target_images: [] }).targetImages, []);
  assert.deepEqual(normalizeTargetImages(undefined, nodes), ['a:1', 'b:2']);
  assert.deepEqual(normalizePayload(null), { nodes: [], targetImages: [], detectedAt: '' });
});

test('manual images use one tagged and deduplicated list for counts and submission', () => {
  assert.deepEqual(parseManualImages(' a:1\r\n\nb:2\na:1\nuntagged\nregistry:5000/app\n'), ['a:1', 'b:2']);
  assert.deepEqual(parseManualImages(' \n'), []);
});

test('target keys round-trip and distinguish ambiguous hyphenated combinations', () => {
  const target = { node: 'worker-a', image: 'registry:5000/team/app:1' };
  assert.deepEqual(parseTargetKey(buildTargetKey(target.node, target.image)), target);
  assert.notEqual(buildTargetKey('worker-a', 'b:1'), buildTargetKey('worker', 'a-b:1'));
});

test('missing targets exclude present images while manual targets retain every chosen pair', () => {
  const nodes = [
    { node: 'a', states: { 'app:1': 'latest' } },
    { node: 'b', states: {} },
  ];
  assert.deepEqual(unconfirmedTargetKeys(nodes, ['app:1', 'db:2']).map(parseTargetKey), [
    { node: 'b', image: 'app:1' },
    { node: 'a', image: 'db:2' },
    { node: 'b', image: 'db:2' },
  ]);
  assert.deepEqual(buildTargets(['a', 'b'], ['app:1', 'db:2']), [
    { node: 'a', image: 'app:1' },
    { node: 'a', image: 'db:2' },
    { node: 'b', image: 'app:1' },
    { node: 'b', image: 'db:2' },
  ]);
  assert.deepEqual(unconfirmedTargetKeys([], ['app:1']), []);
  assert.deepEqual(buildTargets(['a'], []), []);
});

test('required images absent from every node remain selectable and unrelated images are not targets', () => {
  const payload = normalizePayload({
    nodes: [{ node: 'a', states: { 'unrelated:v1': 'latest' } }, { node: 'b', states: {} }],
    target_images: ['challenge:v1', 'nginx:latest'],
  });
  assert.deepEqual(payload.targetImages, ['challenge:v1', 'nginx:latest']);
  assert.equal(unconfirmedTargetKeys(payload.nodes, payload.targetImages).length, 4);
});

test('pull policy controls selection of present and missing pairs', () => {
  const nodes = [{ node: 'a', states: { 'app:1': 'latest' } }, { node: 'b', states: {} }];
  const images = ['app:1', 'nginx:latest'];
  assert.deepEqual(selectableTargetKeys(nodes, images, 'IfNotPresent'), unconfirmedTargetKeys(nodes, images));
  assert.deepEqual(selectableTargetKeys(nodes, images, 'Always').map(parseTargetKey), buildTargets(['a', 'b'], images));
});

test('the last detection decides the image state of every node', () => {
  const node = { node: 'a', states: { 'app:1': 'latest', 'db:2': 'missing' } };
  assert.equal(imageState(node, 'app:1'), IMAGE_STATE_LATEST);
  assert.equal(imageState(node, 'db:2'), IMAGE_STATE_MISSING);
  assert.equal(imageState(node, 'other:1'), IMAGE_STATE_UNVERIFIED);
  const withoutDetection = { node: 'b', states: {} };
  assert.equal(imageState(withoutDetection, 'app:1'), IMAGE_STATE_UNVERIFIED);
  assert.deepEqual(nodeImages(node), ['app:1']);
});

test('a detection result carries its time and the per node answers', () => {
  const payload = normalizePayload({
    nodes: [
      { node: 'a', states: { 'app:1': 'latest', 'db:2': 'missing' } },
      { node: 'b', states: { 'app:1': 'missing', 'db:2': 'missing' } },
    ],
    target_images: ['app:1', 'db:2'],
    detected_at: '2026-01-02T03:04:05Z',
  });
  assert.equal(payload.detectedAt, '2026-01-02T03:04:05Z');
  assert.deepEqual(payload.targetImages, ['app:1', 'db:2']);
  assert.equal(payload.nodes[0].states['db:2'], IMAGE_STATE_MISSING);
  assert.deepEqual(normalizePayload(null).detectedAt, '');
});

test('the detection time is rendered for the last result only', () => {
  assert.equal(formatLogDateTime('', 'en'), '');
  assert.equal(formatLogDateTime('not-a-date', 'en'), 'not-a-date');
  assert.notEqual(formatLogDateTime('2026-01-02T03:04:05Z', 'en'), '');
});

test('every node is selected by default and only explicit deselections are kept', () => {
  const nodes = [{ node: 'a' }, { node: 'b' }];
  assert.deepEqual(selectedNodeNames(nodes, []), ['a', 'b']);
  const deselected = toggleDeselectedNode([], 'a');
  assert.deepEqual(selectedNodeNames(nodes, deselected), ['b']);
  assert.deepEqual(selectedNodeNames([...nodes, { node: 'c' }], deselected), ['b', 'c']);
  assert.deepEqual(selectedNodeNames(nodes, toggleDeselectedNode(deselected, 'a')), ['a', 'b']);
});

test('the state of a required image over the nodes is the most severe one', () => {
  const nodes = normalizeNodes([
    { node: 'node-a', states: { 'app:v1': 'latest', 'old:v1': 'outdated' } },
    { node: 'node-b', states: { 'app:v1': 'latest', 'old:v1': 'outdated' } },
    { node: 'node-c', states: { 'old:v1': 'outdated', 'app:v1': 'missing' } },
  ]);
  assert.equal(imageStatus(nodes, 'old:v1'), IMAGE_STATE_OUTDATED);
  assert.equal(imageStatus(nodes, 'app:v1'), IMAGE_STATE_MISSING);
  assert.deepEqual(statusCounts(nodes, ['old:v1', 'app:v1', 'gone:v1']), {
    [IMAGE_STATE_LATEST]: 0,
    [IMAGE_STATE_PRESENT]: 0,
    [IMAGE_STATE_UNREACHABLE]: 0,
    [IMAGE_STATE_OUTDATED]: 1,
    [IMAGE_STATE_UNVERIFIED]: 1,
    [IMAGE_STATE_MISSING]: 1,
  });
  assert.equal(imageStatus([], 'app:v1'), IMAGE_STATE_UNVERIFIED);
});

test('a registry that does not answer is a state of its own', () => {
  const nodes = normalizeNodes([{ node: 'node-a', states: { 'app:v1': 'unreachable' } }]);
  assert.equal(imageState(nodes[0], 'app:v1'), IMAGE_STATE_UNREACHABLE);
  assert.equal(imageStatus(nodes, 'app:v1'), IMAGE_STATE_UNREACHABLE);
});

test('quick selection separates unpulled pairs from outdated copies', () => {
  const nodes = normalizeNodes([
    { node: 'node-a', states: { 'old:v1': 'outdated' } },
    { node: 'node-b', states: { 'old:v1': 'missing' } },
  ]);
  assert.deepEqual(missingTargetKeys(nodes, ['old:v1', 'app:v1']).map(parseTargetKey), [
    { node: 'node-b', image: 'old:v1' },
    { node: 'node-a', image: 'app:v1' },
    { node: 'node-b', image: 'app:v1' },
  ]);
  assert.deepEqual(updatableTargetKeys(nodes, ['old:v1', 'app:v1']).map(parseTargetKey), [
    { node: 'node-a', image: 'old:v1' },
  ]);
});

test('quick selection of outdated copies covers every node holding the image', () => {
  const nodes = normalizeNodes([
    { node: 'node-a', states: { 'old:v1': 'outdated' } },
    { node: 'node-b', states: { 'old:v1': 'outdated' } },
  ]);
  assert.deepEqual(updatableTargetKeys(nodes, ['old:v1', 'app:v1']).map(parseTargetKey), [
    { node: 'node-a', image: 'old:v1' },
    { node: 'node-b', image: 'old:v1' },
  ]);
  assert.deepEqual(missingTargetKeys(nodes, ['old:v1']), []);
});

test('the operation logs of a scope stay apart and carry their lines', () => {
  const logs = normalizeImageLogs({
    detect: { id: 'run-1', running: true, entries: [{ time: '2026-01-02T03:04:05Z', level: 'info', message: 'detecting' }] },
    warmup: { id: 'run-2', running: false, entries: null },
  });
  assert.equal(logs.detect.id, 'run-1');
  assert.equal(logs.detect.running, true);
  assert.equal(logs.detect.entries.length, 1);
  assert.equal(logs.warmup.id, 'run-2');
  assert.equal(logs.warmup.running, false);
  assert.deepEqual(logs.warmup.entries, []);
});

test('a scope without an operation has no log', () => {
  const logs = normalizeImageLogs({});
  assert.equal(logs.detect, null);
  assert.equal(logs.warmup, null);
  assert.deepEqual(normalizeImageLogs(undefined), { detect: null, warmup: null });
});

test('the run logs keep their operation and their lines apart', () => {
  const logs = normalizeRunLogs({
    logs: [
      { id: 'run-1', target: 'victim:12', kind: 'victim', operation: 'start', running: true, entries: [{ time: '2026-01-02T03:04:05Z', level: 'info', message: 'creating' }] },
      { id: 'run-2', target: 'victim:12', kind: 'victim', operation: 'stop', running: false, entries: null },
    ],
  });
  assert.equal(logs.length, 2);
  assert.equal(runLogByOperation(logs, 'start').id, 'run-1');
  assert.equal(runLogByOperation(logs, 'stop').entries.length, 0);
  assert.equal(runLogByOperation(logs, 'detect'), null);
});

test('a response without run logs keeps no log', () => {
  assert.deepEqual(normalizeRunLogs(undefined), []);
  assert.deepEqual(normalizeRunLogs({ logs: null }), []);
  assert.equal(normalizeRunLog(undefined), null);
});

test('the time of a log line is rendered for both languages', () => {
  assert.equal(formatLogTime('', 'en'), '');
  assert.equal(formatLogTime('not-a-date', 'en'), 'not-a-date');
  assert.notEqual(formatLogTime('2026-01-02T03:04:05Z', 'en'), '');
});
