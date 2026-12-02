export function hasImageTag(image) {
  const value = String(image || '').trim();
  if (!value) return false;
  return value.lastIndexOf(':') > value.lastIndexOf('/');
}

function normalizeImageList(images) {
  if (!Array.isArray(images)) return [];
  return Array.from(new Set(images.map((image) => String(image || '').trim()).filter(hasImageTag))).sort();
}

export const IMAGE_STATE_LATEST = 'latest';
export const IMAGE_STATE_OUTDATED = 'outdated';
export const IMAGE_STATE_PRESENT = 'present';
export const IMAGE_STATE_UNREACHABLE = 'unreachable';
export const IMAGE_STATE_MISSING = 'missing';
export const IMAGE_STATE_UNVERIFIED = 'unverified';

// The states ordered by severity: the state of an image over all nodes is the
// most severe one of them.
export const IMAGE_STATES = [
  IMAGE_STATE_LATEST,
  IMAGE_STATE_PRESENT,
  IMAGE_STATE_UNREACHABLE,
  IMAGE_STATE_OUTDATED,
  IMAGE_STATE_UNVERIFIED,
  IMAGE_STATE_MISSING,
];

// The states that mean the node holds the image.
const HELD_STATES = [IMAGE_STATE_LATEST, IMAGE_STATE_OUTDATED, IMAGE_STATE_PRESENT, IMAGE_STATE_UNREACHABLE];

export const IMAGE_STATE_COLORS = {
  [IMAGE_STATE_LATEST]: 'border-emerald-500/40 text-emerald-300',
  [IMAGE_STATE_PRESENT]: 'border-green-400/30 text-green-300',
  [IMAGE_STATE_OUTDATED]: 'border-amber-500/40 text-amber-300',
  [IMAGE_STATE_UNREACHABLE]: 'border-orange-400/30 text-orange-300',
  [IMAGE_STATE_MISSING]: 'border-red-400/30 text-red-300',
  [IMAGE_STATE_UNVERIFIED]: 'border-neutral-300/20 text-neutral-500',
};

function normalizeStates(data) {
  if (!data || typeof data !== 'object') return {};
  return Object.fromEntries(Object.entries(data).filter(([, state]) => IMAGE_STATES.includes(state)));
}

export function normalizeNodes(data) {
  if (!Array.isArray(data)) return [];
  return data
    .map((item) => ({
      node: item?.node || '',
      states: normalizeStates(item?.states),
    }))
    .filter((item) => item.node)
    .sort((a, b) => a.node.localeCompare(b.node));
}

// nodeImages returns the images the node holds.
export function nodeImages(node) {
  return Object.keys(node.states)
    .filter((image) => HELD_STATES.includes(node.states[image]))
    .sort();
}

export function normalizeTargetImages(data, nodes) {
  if (Array.isArray(data)) {
    return normalizeImageList(data);
  }
  return Array.from(new Set(nodes.flatMap((node) => nodeImages(node)))).sort();
}

export function normalizePayload(data) {
  const nodes = normalizeNodes(data?.nodes);
  return {
    nodes,
    targetImages: normalizeTargetImages(data?.target_images, nodes),
    detectedAt: String(data?.detected_at || ''),
  };
}

export function parseManualImages(text) {
  return Array.from(
    new Set(
      text
        .split('\n')
        .map((item) => item.trim())
        .filter(hasImageTag)
    )
  );
}

// Every detected node is selected by default; the deselected list carries the explicit exclusions.
export function selectedNodeNames(nodes, deselected) {
  return nodes.map((node) => node.node).filter((name) => !deselected.includes(name));
}

export function toggleDeselectedNode(deselected, nodeName) {
  return deselected.includes(nodeName) ? deselected.filter((name) => name !== nodeName) : [...deselected, nodeName];
}

export function buildTargetKey(node, image) {
  return `${node}\u0000${image}`;
}

export function parseTargetKey(key) {
  const [node, image] = key.split('\u0000');
  return { node, image };
}

export function buildTargets(nodes, images) {
  return nodes.flatMap((node) => images.map((image) => ({ node, image })));
}

// The state of an image on a node. An image the last detection did not cover
// was never proven, so it stays unverified.
export function imageState(node, image) {
  return node.states[image] || IMAGE_STATE_UNVERIFIED;
}

// The state of an image over all nodes is the most severe state of them.
export function imageStatus(nodes, image) {
  if (nodes.length === 0) return IMAGE_STATE_UNVERIFIED;
  let status = IMAGE_STATE_LATEST;
  for (const node of nodes) {
    const state = imageState(node, image);
    if (IMAGE_STATES.indexOf(state) > IMAGE_STATES.indexOf(status)) {
      status = state;
    }
  }
  return status;
}

// statusCounts counts the state of every required image.
export function statusCounts(nodes, images) {
  const counts = Object.fromEntries(IMAGE_STATES.map((state) => [state, 0]));
  images.forEach((image) => {
    counts[imageStatus(nodes, image)] += 1;
  });
  return counts;
}

export function unconfirmedTargetKeys(nodes, images) {
  return images.flatMap((image) =>
    nodes
      .filter((node) => !HELD_STATES.includes(imageState(node, image)))
      .map((node) => buildTargetKey(node.node, image))
  );
}

export function selectableTargetKeys(nodes, images, pullPolicy) {
  if (pullPolicy === 'Always') {
    return buildTargets(
      nodes.map((node) => node.node),
      images
    ).map(({ node, image }) => buildTargetKey(node, image));
  }
  return unconfirmedTargetKeys(nodes, images);
}

// Pairs of nodes that do not hold the image yet.
export function missingTargetKeys(nodes, images) {
  return images.flatMap((image) =>
    nodes
      .filter((node) => {
        const state = imageState(node, image);
        return state === IMAGE_STATE_MISSING || state === IMAGE_STATE_UNVERIFIED;
      })
      .map((node) => buildTargetKey(node.node, image))
  );
}

// Pairs of nodes that hold an image the registry serves a different digest for.
export function updatableTargetKeys(nodes, images) {
  return images.flatMap((image) =>
    nodes
      .filter((node) => imageState(node, image) === IMAGE_STATE_OUTDATED)
      .map((node) => buildTargetKey(node.node, image))
  );
}

export function completedImageTargetKeys(targets, batch) {
  const completedNodes = new Set(
    batch.items.filter((item) => ['success', 'skipped'].includes(item.status)).map((item) => item.id)
  );
  return targets
    .filter((target) => completedNodes.has(target.node))
    .map(({ node, image }) => buildTargetKey(node, image));
}

// normalizeImageLogs keeps the latest log of every operation of one scope. The
// detection and the warmup of a scope stay apart.
export function normalizeImageLogs(data) {
  return {
    detect: normalizeImageRunLog(data?.detect),
    warmup: normalizeImageRunLog(data?.warmup),
  };
}

function normalizeImageRunLog(log) {
  if (!log || typeof log !== 'object') return null;
  return {
    ...log,
    running: Boolean(log.running),
    entries: Array.isArray(log.entries) ? log.entries : [],
  };
}
