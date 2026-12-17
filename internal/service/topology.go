package service

import (
	"fmt"
	"slices"
	"strings"

	"github.com/compose-spec/compose-go/v2/types"

	"CBCTF/internal/model"
)

// rangeChallenge 判断 compose 是否声明了网段之间的三层互通。
func rangeChallenge(project *types.Project) bool {
	for _, network := range project.Networks {
		if peers, ok := network.Extensions[model.XPeersExtension].([]string); ok && len(peers) > 0 {
			return true
		}
	}
	return false
}

// serviceSelectsNetwork 判断 service 是否选了自定义网段。
// compose 会给没写 networks 的 service 注入一个空的 default 网段。
func serviceSelectsNetwork(service types.ServiceConfig) bool {
	for name := range service.Networks {
		if name != "default" {
			return true
		}
	}
	return false
}

// networkName 返回 compose 里网段的作者视角名字。
// compose 会给网段名加上项目名前缀,作者写的是不带前缀的名字。
func networkName(project *types.Project, name string) string {
	return strings.TrimPrefix(name, project.Name+"_")
}

// definedNetworkNames 返回 compose 中定义的自定义网段名。
func definedNetworkNames(project *types.Project) map[string]struct{} {
	names := make(map[string]struct{})
	for _, network := range project.Networks {
		name := networkName(project, network.Name)
		if name == "" || name == "default" {
			continue
		}
		names[name] = struct{}{}
	}
	return names
}

// parseRangeTopology 解析网段之间声明的三层互通。
// 网段用 x-peers 申明对端网段,互通是双向的,平台据此互相放行对方网段。
func parseRangeTopology(project *types.Project) (*model.RangeConfig, model.RetVal) {
	networks := definedNetworkNames(project)
	links := make([]model.PeerLink, 0)
	seen := make(map[string]struct{})
	for _, network := range project.Networks {
		name := networkName(project, network.Name)
		if name == "" || name == "default" {
			continue
		}
		peers, _ := network.Extensions[model.XPeersExtension].([]string)
		for _, peer := range peers {
			peer = strings.TrimSpace(peer)
			if peer == "" {
				continue
			}
			if peer == name {
				return nil, invalidComposeYamlRetVal(fmt.Sprintf("network %s x-peers must not reference itself", name))
			}
			if _, ok := networks[peer]; !ok {
				return nil, invalidComposeYamlRetVal(fmt.Sprintf("network %s x-peers references undefined network %s", name, peer))
			}
			// 互通是双向的,两侧都申明时只算一条,顺序也固定下来。
			from, to := name, peer
			if from > to {
				from, to = to, from
			}
			key := from + "|" + to
			if _, ok := seen[key]; ok {
				continue
			}
			seen[key] = struct{}{}
			links = append(links, model.PeerLink{From: from, To: to})
		}
	}
	if len(links) == 0 {
		return nil, model.SuccessRetVal()
	}
	slices.SortFunc(links, func(a, b model.PeerLink) int {
		if a.From != b.From {
			return strings.Compare(a.From, b.From)
		}
		return strings.Compare(a.To, b.To)
	})
	return &model.RangeConfig{Peers: links}, model.SuccessRetVal()
}
