package ratelimit

import "net/netip"

// allowlist holds the clients that skip the limits.
type allowlist struct {
	addrs    map[netip.Addr]struct{}
	prefixes []netip.Prefix
}

// newAllowlist reads the addresses and the prefixes of an allowlist.
func newAllowlist(entries []string) allowlist {
	list := allowlist{
		addrs: make(map[netip.Addr]struct{}, len(entries)),
	}
	for _, entry := range entries {
		if prefix, err := netip.ParsePrefix(entry); err == nil {
			list.prefixes = append(list.prefixes, prefix)
			continue
		}
		if addr, err := netip.ParseAddr(entry); err == nil {
			list.addrs[addr.Unmap()] = struct{}{}
		}
	}
	return list
}

// Contains reports whether the address is in the allowlist.
func (a allowlist) Contains(rawIP string) bool {
	addr, err := netip.ParseAddr(rawIP)
	if err != nil {
		return false
	}
	addr = addr.Unmap()
	if _, ok := a.addrs[addr]; ok {
		return true
	}
	for _, prefix := range a.prefixes {
		if prefix.Contains(addr) {
			return true
		}
	}
	return false
}
