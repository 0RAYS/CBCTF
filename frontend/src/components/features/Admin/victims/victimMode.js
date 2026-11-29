// 靶机实例的运行形态。pod 共享一个 Pod 网络,vpc 独占 Kube-OVN 子网。
export const VICTIM_MODES = ['pod', 'vpc'];

const MODE_STYLE = {
  pod: { dot: 'bg-blue-400', chip: 'text-blue-300 border-blue-400/40 bg-blue-400/10' },
  vpc: { dot: 'bg-purple-400', chip: 'text-purple-300 border-purple-400/40 bg-purple-400/10' },
};

export function victimMode(victim) {
  return VICTIM_MODES.includes(victim?.mode) ? victim.mode : 'pod';
}

export function victimModeStyle(victim) {
  return MODE_STYLE[victimMode(victim)];
}
