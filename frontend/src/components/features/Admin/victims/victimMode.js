// 靶机实例的运行形态。pod 共享一个 Pod 网络,vpc 独占 Kube-OVN 子网,range 是靶场实例。
export const VICTIM_MODES = ['pod', 'vpc', 'range'];

const MODE_STYLE = {
  pod: { dot: 'bg-blue-400', chip: 'text-blue-300 border-blue-400/40 bg-blue-400/10' },
  vpc: { dot: 'bg-purple-400', chip: 'text-purple-300 border-purple-400/40 bg-purple-400/10' },
  range: { dot: 'bg-amber-400', chip: 'text-amber-300 border-amber-400/40 bg-amber-400/10' },
};

export function victimMode(victim) {
  if (VICTIM_MODES.includes(victim?.mode)) return victim.mode;
  return victim?.kind === 'range' ? 'range' : 'pod';
}

export function victimModeStyle(victim) {
  return MODE_STYLE[victimMode(victim)];
}
