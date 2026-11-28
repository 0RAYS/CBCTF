// Returns the "ip:port" part of an address entry.
export function copyableAddress(target) {
  const value = typeof target === 'string' ? target.trim() : '';
  if (!value) return '';
  const address = value.split(/\s+/).pop();
  return address.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '');
}

// Picks the SSH endpoint out of the exposed target list.
export function parseSshEndpoint(targets = []) {
  for (const item of targets) {
    const [name, location] = String(item || '').split(': ');
    if (name !== 'ssh') continue;
    const matched = /^(\w+):\/\/([^:]+):(\d+)$/.exec(String(location || ''));
    if (matched) return { host: matched[2], port: matched[3] };
  }
  return null;
}
