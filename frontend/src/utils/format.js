const BYTE_UNITS = ['B', 'KB', 'MB', 'GB', 'TB'];

// formatBytes 以 1024 为进制格式化字节数,固定保留 fractionDigits 位小数。
export function formatBytes(bytes, fractionDigits = 2) {
  const value = Number(bytes) || 0;
  if (value < 1024) return `${value} B`;
  const exponent = Math.min(Math.floor(Math.log(value) / Math.log(1024)), BYTE_UNITS.length - 1);
  return `${(value / 1024 ** exponent).toFixed(fractionDigits)} ${BYTE_UNITS[exponent]}`;
}

// formatTimeLeft 把剩余秒数写成 HH:MM:SS。
export function formatTimeLeft(seconds) {
  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  return [hours, minutes, secs].map((part) => part.toString().padStart(2, '0')).join(':');
}
