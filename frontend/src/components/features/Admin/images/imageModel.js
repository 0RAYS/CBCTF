export function hasImageTag(image) {
  const value = String(image || '').trim();
  if (!value) return false;
  return value.lastIndexOf(':') > value.lastIndexOf('/');
}

function normalizeImageList(images) {
  if (!Array.isArray(images)) return [];
  return Array.from(new Set(images.map((image) => String(image || '').trim()).filter(hasImageTag))).sort();
}

export const IMAGE_FRESHNESS_LATEST = 'latest';
export const IMAGE_FRESHNESS_OUTDATED = 'outdated';
export const IMAGE_FRESHNESS_UNKNOWN = 'unknown';

export function normalizeFreshness(data) {
  if (!data || typeof data !== 'object') return {};
  const states = [IMAGE_FRESHNESS_LATEST, IMAGE_FRESHNESS_OUTDATED, IMAGE_FRESHNESS_UNKNOWN];
  return Object.fromEntries(Object.entries(data).filter(([, state]) => states.includes(state)));
}

export function normalizeNodes(data) {
  if (!Array.isArray(data)) return [];
  return data
    .map((item) => ({
      node: item?.node || '',
      images: normalizeImageList(item?.images),
      missing: normalizeImageList(item?.missing),
      freshness: normalizeFreshness(item?.freshness),
    }))
    .filter((item) => item.node)
    .sort((a, b) => a.node.localeCompare(b.node));
}

export function normalizeTargetImages(data, nodes) {
  if (Array.isArray(data)) {
    return normalizeImageList(data);
  }
  return Array.from(new Set(nodes.flatMap((node) => node.images))).sort();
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

export const IMAGE_STATE_PRESENT = 'present';
export const IMAGE_STATE_MISSING = 'missing';
export const IMAGE_STATE_UNVERIFIED = 'unverified';

export const IMAGE_COVERAGE_PRESENT = 'present';
export const IMAGE_COVERAGE_MISSING = 'missing';
export const IMAGE_COVERAGE_UPDATABLE = 'updatable';

export const IMAGE_COVERAGE_COLORS = {
  [IMAGE_COVERAGE_MISSING]: 'border-red-400/30 text-red-300',
  [IMAGE_COVERAGE_UPDATABLE]: 'border-amber-400/30 text-amber-300',
  [IMAGE_COVERAGE_PRESENT]: 'border-green-400/30 text-green-300',
};

// A node holds an image only when the last detection proved it; the rest is proven absent or unverified.
export function imageState(node, image) {
  if (node.images.includes(image)) return IMAGE_STATE_PRESENT;
  if (node.missing.includes(image)) return IMAGE_STATE_MISSING;
  return IMAGE_STATE_UNVERIFIED;
}

// Coverage of a required image: a node that cannot prove it holds the image counts as missing,
// and an image every node holds but the registry serves a newer digest for counts as updatable.
export function imageCoverage(nodes, image) {
  if (nodes.some((node) => imageState(node, image) !== IMAGE_STATE_PRESENT)) return IMAGE_COVERAGE_MISSING;
  if (nodes.some((node) => node.freshness[image] === IMAGE_FRESHNESS_OUTDATED)) return IMAGE_COVERAGE_UPDATABLE;
  return IMAGE_COVERAGE_PRESENT;
}

export function coverageCounts(nodes, images) {
  const counts = {
    [IMAGE_COVERAGE_MISSING]: 0,
    [IMAGE_COVERAGE_PRESENT]: 0,
    [IMAGE_COVERAGE_UPDATABLE]: 0,
  };
  images.forEach((image) => {
    counts[imageCoverage(nodes, image)] += 1;
  });
  return counts;
}

export function unconfirmedTargetKeys(nodes, images) {
  return images.flatMap((image) =>
    nodes.filter((node) => !node.images.includes(image)).map((node) => buildTargetKey(node.node, image))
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
    nodes.filter((node) => !node.images.includes(image)).map((node) => buildTargetKey(node.node, image))
  );
}

// Pairs of nodes that hold an image the registry serves a different digest for.
export function updatableTargetKeys(nodes, images) {
  return images
    .filter((image) => imageCoverage(nodes, image) === IMAGE_COVERAGE_UPDATABLE)
    .flatMap((image) => nodes.map((node) => buildTargetKey(node.node, image)));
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

export function formatLogTime(value, language) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleTimeString(language || undefined, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function formatDetectionTime(value, language) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString(language || undefined, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}
