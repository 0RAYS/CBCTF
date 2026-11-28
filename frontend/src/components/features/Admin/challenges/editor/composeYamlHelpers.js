export const stripYamlValue = (value = '') => {
  const trimmed = String(value).trim();
  if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
};

export const parseKeyValueLine = (line) => {
  const index = line.indexOf(':');
  if (index === -1) return null;
  return { key: line.slice(0, index).trim(), value: stripYamlValue(line.slice(index + 1)) };
};

export const parseIntegerValue = (value) => {
  const trimmed = String(value || '').trim();
  if (!/^-?\d+$/.test(trimmed)) return null;
  return Number.parseInt(trimmed, 10);
};

// 流式写法 {from: a, to: b} 与块式写法等价，出题人两种都可能写。
export const parseFlowMapping = (text) => {
  const body = text.replace(/^\{/, '').replace(/\}$/, '');
  return body.split(',').reduce((result, part) => {
    const pair = parseKeyValueLine(part.trim());
    if (pair) result[pair.key] = pair.value;
    return result;
  }, {});
};
