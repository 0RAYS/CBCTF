export const RUN_STATUS_COLORS = {
  waiting: { chip: 'bg-yellow-400/10 text-yellow-400 border-yellow-400/30', dot: 'bg-yellow-400' },
  pending: { chip: 'bg-geek-400/10 text-geek-400 border-geek-400/30', dot: 'bg-geek-400' },
  terminating: { chip: 'bg-orange-400/10 text-orange-300 border-orange-400/30', dot: 'bg-orange-400' },
  running: { chip: 'bg-green-400/10 text-green-400 border-green-400/30', dot: 'bg-green-400' },
  stopped: { chip: 'bg-neutral-500/10 text-neutral-400 border-neutral-500/30', dot: 'bg-neutral-500' },
};

export const RUNNING_STATUSES = ['waiting', 'pending', 'running'];

export const isStoppedStatus = (status) => status === 'stopped';
