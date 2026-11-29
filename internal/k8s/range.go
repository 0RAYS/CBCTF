package k8s

import (
	"CBCTF/internal/model"
)

// peerRoutes 返回节点到对端网段的静态路由。
// 节点只连着本网段,到互通网段的流量交给本网段的网关转发;
// 集群默认路由不属于靶场,不能用它跨段。
func peerRoutes(victim model.Victim, network string) []model.Route {
	cidrByName := make(map[string]string)
	gateway := ""
	for _, subnet := range victim.Spec.NetworkPlan.Subnets {
		if subnet == nil {
			continue
		}
		cidrByName[subnet.DefName] = subnet.CIDRBlock
		if subnet.DefName == network {
			gateway = subnet.Gateway
		}
	}
	if gateway == "" {
		return nil
	}
	routes := make([]model.Route, 0)
	for _, link := range victim.Spec.Peers {
		peer := ""
		switch network {
		case link.From:
			peer = link.To
		case link.To:
			peer = link.From
		default:
			continue
		}
		if cidr := cidrByName[peer]; cidr != "" {
			routes = append(routes, model.Route{Dst: cidr, Gw: gateway})
		}
	}
	return routes
}
