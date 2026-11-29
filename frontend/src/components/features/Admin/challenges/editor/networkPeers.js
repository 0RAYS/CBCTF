// 网段之间的互通是双向的, 一侧申明对端时另一侧同步申明。
const linkPeer = (networks, peerName, selfName, linked) => {
  if (!peerName || peerName === selfName) return;
  const index = networks.findIndex((item) => (item.name || '').trim() === peerName);
  if (index < 0) return;
  const peers = networks[index].peers || [];
  if (linked === peers.includes(selfName)) return;
  networks[index] = {
    ...networks[index],
    peers: linked ? [...peers, selfName] : peers.filter((item) => item !== selfName),
  };
};

// 可选的对端网段: 不能选自己, 也不能选同一个网段里已经申明过的对端。
export const peerOptions = (networks, index, peerIndex) => {
  const network = networks[index] || {};
  const peers = network.peers || [];
  const taken = peers.filter((_, i) => i !== peerIndex);
  const name = (network.name || '').trim();
  return networks
    .map((item) => (item.name || '').trim())
    .filter((candidate) => candidate && candidate !== name && !taken.includes(candidate));
};

export const setNetworkPeer = (networks, index, peerIndex, value) => {
  const network = networks[index] || {};
  const peers = network.peers || [];
  const previous = (peers[peerIndex] || '').trim();
  const next = peerIndex < peers.length ? peers.map((item, i) => (i === peerIndex ? value : item)) : [...peers, value];
  const updated = networks.map((item, i) => (i === index ? { ...item, peers: next } : item));
  if (previous && previous !== value.trim()) {
    linkPeer(updated, previous, network.name.trim(), false);
  }
  linkPeer(updated, value.trim(), network.name.trim(), true);
  return updated;
};

export const removeNetworkPeer = (networks, index, peerIndex) => {
  const network = networks[index] || {};
  const peers = network.peers || [];
  const updated = networks.map((item, i) =>
    i === index ? { ...item, peers: peers.filter((_, row) => row !== peerIndex) } : item
  );
  linkPeer(updated, (peers[peerIndex] || '').trim(), network.name.trim(), false);
  return updated;
};
