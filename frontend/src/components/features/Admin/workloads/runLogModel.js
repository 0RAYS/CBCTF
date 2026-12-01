// normalizeRunLog keeps the fields of one run log.
export function normalizeRunLog(log) {
  if (!log || typeof log !== 'object') return null;
  return {
    id: String(log.id || ''),
    target: String(log.target || ''),
    kind: String(log.kind || ''),
    operation: String(log.operation || ''),
    source: String(log.source || ''),
    started_at: log.started_at || '',
    running: Boolean(log.running),
    entries: Array.isArray(log.entries) ? log.entries : [],
  };
}

// normalizeRunLogs keeps the run logs of a response.
export function normalizeRunLogs(data) {
  const logs = Array.isArray(data?.logs) ? data.logs : [];
  return logs.map(normalizeRunLog).filter(Boolean);
}

// runLogByOperation finds the log of one operation of a target.
export function runLogByOperation(logs, operation) {
  return logs.find((log) => log.operation === operation) || null;
}

// formatLogTime formats the time of a log line.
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

// formatLogDateTime formats the moment a run started.
export function formatLogDateTime(value, language) {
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
