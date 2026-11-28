package service

import (
	"fmt"
	"net/netip"

	"CBCTF/internal/i18n"
	"CBCTF/internal/model"
	"CBCTF/internal/utils"
)

// buildRangeSpec 构造靶场实例的规格。
// 玩家网关不属于实例拓扑,平台在实例就绪后单独创建它。
func buildRangeSpec(challenge model.Challenge, victim model.Victim, source victimSpecSource) (model.VictimSpec, model.RetVal) {
	template := model.ChallengeTemplate{Mode: challenge.Template.Mode, Pods: make([]model.ChallengePodTemplate, 0, len(challenge.Template.Pods))}
	for _, pod := range challenge.Template.Pods {
		if pod.Role == model.RangeGatewayRole {
			continue
		}
		template.Pods = append(template.Pods, pod)
	}
	source.Template = template
	spec, ret := buildVictimSpec(nil, victim, source)
	if !ret.OK {
		return model.VictimSpec{}, ret
	}
	spec.FrpEnabled = false
	if challenge.RangeConfig != nil {
		spec.Routes = challenge.RangeConfig.Routes
	}
	if ret = addRangeAccessSubnet(&spec, challenge, victim); !ret.OK {
		return model.VictimSpec{}, ret
	}
	return spec, model.SuccessRetVal()
}

// addRangeAccessSubnet 把玩家接入网段写进实例的网段规划。
// 网关在实例就绪后挂到这个网段上,网段因此由实例创建,随实例一起回收。
func addRangeAccessSubnet(spec *model.VictimSpec, challenge model.Challenge, victim model.Victim) model.RetVal {
	if challenge.RangeConfig == nil {
		return model.SuccessRetVal()
	}
	gateway, ok := model.GatewayOf(challenge.Template, challenge.RangeConfig.AccessNetwork)
	if !ok || gateway.Subnet.CIDR == "" || gateway.Subnet.Gateway == "" {
		return model.FailRetVal(i18n.Model.CreateError, "RangeAccessNetwork", challenge.RangeConfig.AccessNetwork, nil)
	}
	for _, subnet := range spec.NetworkPlan.Subnets {
		if subnet == nil || subnet.DefName != gateway.Subnet.Name {
			continue
		}
		subnet.ExcludeIps = append(subnet.ExcludeIps, gateway.Network.IP)
		return model.SuccessRetVal()
	}
	if spec.NetworkPlan.Name == "" {
		// 节点共享一个 Pod 时实例没有 VPC,接入网段要单独建出来给跳板挂载。
		spec.NetworkPlan.Name = fmt.Sprintf("vpc-%d-%d-%s", victim.ChallengeID, victim.UserID.V, utils.RandHexStr(6))
	}
	spec.NetworkPlan.Subnets = append(spec.NetworkPlan.Subnets, &model.Subnet{
		DefName:      gateway.Subnet.Name,
		Name:         fmt.Sprintf("net-%d-%d-%s", victim.ChallengeID, victim.UserID.V, utils.RandHexStr(6)),
		CIDRBlock:    gateway.Subnet.CIDR,
		Gateway:      gateway.Subnet.Gateway,
		ExcludeIps:   []string{gateway.Network.IP},
		NetAttachDef: &model.NetAttachDef{Name: fmt.Sprintf("nad-%d-%d-%s", victim.ChallengeID, victim.UserID.V, utils.RandHexStr(6))},
	})
	if !spec.SharedPod || len(spec.Pods) == 0 {
		return model.SuccessRetVal()
	}
	// 节点共享一个 Pod 时只有一个地址,把它挂到接入网段上,
	// 跳板与选手才知道去哪里找节点。
	address, ret := sharedPodAddress(gateway)
	if !ret.OK {
		return ret
	}
	spec.Pods[0].Networks = append(spec.Pods[0].Networks, model.Network{
		Definition: gateway.Subnet,
		Attachment: model.NetworkAttachment{Name: gateway.Subnet.Name, IP: address},
	})
	return model.SuccessRetVal()
}

// sharedPodAddress 给共享 Pod 的节点挑接入网段上的地址。
// 网关与网关地址已经占用,取网段里第一个没用掉的地址。
func sharedPodAddress(gateway model.RangeGateway) (string, model.RetVal) {
	prefix, err := netip.ParsePrefix(gateway.Subnet.CIDR)
	if err != nil {
		return "", model.FailRetVal(i18n.Model.CreateError, "RangeAccessNetwork", gateway.Subnet.CIDR, err)
	}
	used := map[string]bool{gateway.Subnet.Gateway: true, gateway.Network.IP: true}
	address := prefix.Masked().Addr().Next()
	for prefix.Contains(address) && used[address.String()] {
		address = address.Next()
	}
	if !prefix.Contains(address) {
		return "", model.FailRetVal(i18n.Model.CreateError, "RangeAccessNetwork", gateway.Subnet.CIDR, nil)
	}
	return address.String(), model.SuccessRetVal()
}
