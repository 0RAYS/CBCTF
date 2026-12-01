export const GENERATOR_PAGE_SIZE = 20;

export const isGeneratorStoppable = (generator) => generator?.status === 'running';

export function buildGeneratorListParams(filters, page, deleted, pageSize = GENERATOR_PAGE_SIZE) {
  const params = { ...filters, limit: pageSize, offset: (page - 1) * pageSize };
  delete params.deleted;
  if (deleted) params.deleted = true;
  return Object.fromEntries(Object.entries(params).filter(([, value]) => value !== ''));
}

export function normalizeStartCount(value) {
  const count = Number.parseInt(value, 10);
  return Number.isFinite(count) ? Math.max(0, count) : 0;
}

export function expandStartCounts(counts) {
  // Repeated challenge IDs request independent generator instances.
  return Object.entries(counts).flatMap(([id, count]) => Array(normalizeStartCount(count)).fill(id));
}

export function retainStoppableSelection(selectedIds, generators) {
  const stoppableIds = new Set(generators.filter(isGeneratorStoppable).map((generator) => generator.id));
  return selectedIds.filter((id) => stoppableIds.has(id));
}

export function getGeneratorResponseData(response) {
  if (response?.code !== 200) throw new Error(response?.msg || 'Generator request failed');
  return response.data ?? {};
}
