// Lowercases a backend instance status and drops the values the UI does not model.
export const normalizeInstanceStatus = (status) => {
  const normalized = typeof status === 'string' ? status.toLowerCase() : '';
  return ['waiting', 'pending', 'terminating', 'running'].includes(normalized) ? normalized : '';
};

// Reports whether an instance is on its way between stopped and running.
export const isInstanceTransitioning = (status) => ['waiting', 'pending', 'terminating'].includes(status);
