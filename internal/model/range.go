package model

// RangeConfig 靶场题目的网段互通配置。
type RangeConfig struct {
	Peers []PeerLink `json:"peers"`
}

// PeerLink 声明两个网段之间三层互通,平台据此互相放行对方网段。
type PeerLink struct {
	From string `json:"from"`
	To   string `json:"to"`
}

// DeepCopy 返回靶场配置的副本。
func (c *RangeConfig) DeepCopy() *RangeConfig {
	if c == nil {
		return nil
	}
	copied := *c
	copied.Peers = append([]PeerLink(nil), c.Peers...)
	return &copied
}
