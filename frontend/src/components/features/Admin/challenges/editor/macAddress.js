// 虚拟机网卡的默认 MAC:本地管理的单播地址,组播地址内核挂不上网卡。
export function randomMacAddress() {
  const bytes = Array.from({ length: 6 }, () => Math.floor(Math.random() * 256));
  bytes[0] = 0x02;
  return bytes.map((byte) => byte.toString(16).padStart(2, '0')).join(':');
}
