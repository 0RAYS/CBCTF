const batchStates = new Set(['success', 'partial', 'failed', 'cancelled']);

// Two API contracts: direct batch data, or the contest import envelope's selected `batch` field.
export function getBatchResult(response, nested = false) {
  const batch = nested ? response?.data?.batch : response?.data;
  return batch && batchStates.has(batch.status) && Array.isArray(batch.items) ? batch : null;
}

export function hasBatchProgress(batch) {
  return (
    !!batch && (batch.succeeded > 0 || batch.skipped > 0 || batch.items.some((item) => hasBatchProgress(item.details)))
  );
}

export function batchTone(batch) {
  if (batch.status === 'success') return 'success';
  return batch.status === 'partial' || batch.status === 'cancelled' || hasBatchProgress(batch) ? 'warning' : 'danger';
}

export function completedBatchIds(batch) {
  return batch.items.filter((item) => ['success', 'skipped'].includes(item.status)).map((item) => item.id);
}

export function remainingBatchIds(ids, batch) {
  const completed = new Set(completedBatchIds(batch));
  return ids.filter((id) => !completed.has(String(id)));
}

export function remainingGeneratorCounts(submitted, batch) {
  const completed = batch.items.filter((item) => ['success', 'skipped'].includes(item.status));
  const counts = {};
  submitted.forEach((id, index) => {
    const prefix = `challenge:${id}/instance:${index + 1}`;
    if (!completed.some((item) => item.id === prefix || item.id.startsWith(`${prefix}/generator:`))) {
      counts[id] = (counts[id] || 0) + 1;
    }
  });
  return counts;
}

export function batchRows(batch, parents = []) {
  return batch.items.flatMap((item) => {
    const path = [...parents, item.id];
    const row = { ...item, path: path.join(' / ') };
    return item.details ? [row, ...batchRows(item.details, path)] : [row];
  });
}

// Batch item codes are backend message keys. Per-object codes fall back to the
// family wording, so a new object needs no new locale entry.
export function batchErrorKeys(code) {
  const parts = String(code || '').split('.');
  const operation = parts.pop();
  const exact = `admin.batch.errors.${code}`;
  if (parts.length < 2 || !operation) return [exact];
  const generic = `admin.batch.errors.${parts[0]}.${operation}`;
  return generic === exact ? [exact] : [exact, generic];
}

export function remainingVictimChallenges(ids, batch) {
  const teamsPerChallenge = batch.requested / ids.length;
  if (!Number.isInteger(teamsPerChallenge) || teamsPerChallenge <= 0) return ids;
  return ids.filter((id) => {
    const items = batch.items.filter((item) => item.id.endsWith(`/challenge:${id}`));
    return items.length !== teamsPerChallenge || items.some((item) => !['success', 'skipped'].includes(item.status));
  });
}
