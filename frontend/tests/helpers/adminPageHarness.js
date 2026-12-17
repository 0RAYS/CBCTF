// Stubs of the UI, store and API modules the admin pages under test import.
// Every API call stays pending until the test settles it.
export {
  useState,
  useRef,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useCallback,
  useTranslation,
  toast,
  notices,
} from '#tests/helpers/pollingHookHarness.js';
export { findElement } from '#tests/helpers/systemLogsHarness.js';

export const Button = 'Button';
export const Card = 'Card';
export const Input = 'Input';
export const Textarea = 'Textarea';
export const List = 'List';
export const Modal = 'Modal';
export const Pagination = 'Pagination';
export const Spinner = 'Spinner';
export const IconUpload = 'IconUpload';
export const IconEdit = 'IconEdit';
export const IconPlayerPlay = 'IconPlayerPlay';
export const motion = { div: 'motion.div' };

export const dispatched = [];
export const useDispatch = () => (action) => {
  dispatched.push(action);
  return action;
};
export const setBranding = (branding) => ({ type: 'branding/set', branding });
export const fetchBranding = () => ({ type: 'branding/fetch' });

export const calls = [];
const record = (name) => (...args) =>
  new Promise((resolve, reject) => {
    calls.push({ name, args, resolve, reject });
  });

export const getAdminBranding = record('getAdminBranding');
export const updateAdminBranding = record('updateAdminBranding');
export const uploadBrandingLogo = record('uploadBrandingLogo');
export const getCronJobList = record('getCronJobList');
export const updateCronJob = record('updateCronJob');
export const runCronJob = record('runCronJob');

export const polls = [];
export const startVisiblePolling = (task, interval) => {
  const poll = { task, interval, stopped: false };
  polls.push(poll);
  return () => {
    poll.stopped = true;
  };
};
