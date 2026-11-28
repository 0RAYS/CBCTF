import { createGuideRange, validationKey } from '@/components/features/Admin/challenges/editor/guideModel.js';
import {
  parseFlowMapping,
  parseIntegerValue,
  parseKeyValueLine,
} from '@/components/features/Admin/challenges/editor/composeYamlHelpers.js';

export const createRangeParserState = () => ({ range: null, list: '', route: null });

// 解析 x-range 段落的每一行，返回这一行的错误。
export const parseRangeLine = (state, line, t) => {
  const errors = [];
  if (!state.range) state.range = createGuideRange();
  const range = state.range;
  const { text, indent, index } = line;
  if (indent === 2) {
    const pair = parseKeyValueLine(text);
    if (!pair) return errors;
    state.route = null;
    if (pair.key === 'routes' && pair.value === '') {
      state.list = 'routes';
      return errors;
    }
    state.list = '';
    if (['pool_size', 'max_leased', 'lease_duration'].includes(pair.key)) {
      const parsed = parseIntegerValue(pair.value);
      if (parsed === null) {
        errors.push(t(validationKey('rangeNumberInvalid'), { line: index, field: pair.key }));
      } else if (pair.key === 'pool_size') range.poolSize = parsed;
      else if (pair.key === 'max_leased') range.maxLeased = parsed;
      else range.leaseDuration = parsed;
    } else if (pair.key === 'gateway') range.gateway = pair.value;
    else if (pair.key === 'access_network') range.accessNetwork = pair.value;
    else if (pair.key === 'ssh_user') range.sshUser = pair.value;
    else {
      errors.push(t(validationKey('unsupportedRangeField'), { line: index, field: pair.key }));
    }
    return errors;
  }
  if (indent === 4 && state.list === 'routes' && text.startsWith('- ')) {
    const body = text.slice(2).trim();
    const route = { from: '', to: '' };
    range.routes.push(route);
    if (body.startsWith('{')) {
      const flow = parseFlowMapping(body);
      route.from = flow.from || '';
      route.to = flow.to || '';
      state.route = null;
    } else {
      state.route = route;
      const pair = parseKeyValueLine(body);
      if (pair?.key === 'from') route.from = pair.value;
      else if (pair?.key === 'to') route.to = pair.value;
    }
    return errors;
  }
  if (indent === 6 && state.list === 'routes' && state.route) {
    const pair = parseKeyValueLine(text);
    if (pair?.key === 'from') state.route.from = pair.value;
    else if (pair?.key === 'to') state.route.to = pair.value;
    return errors;
  }
  errors.push(t(validationKey('unparseableLine'), { line: index }));
  return errors;
};
