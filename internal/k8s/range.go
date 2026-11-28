package k8s

import (
	"context"
	"time"

	corev1 "k8s.io/api/core/v1"

	"CBCTF/internal/config"
	"CBCTF/internal/i18n"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
)

// StartRangeGateway 创建玩家跳板。
// 跳板是租约级资源:SSH 配置、Pod 与 Service 都挂在实例的资源树上,实例销毁时一并回收。
// 跳板是平台固定容器,只提供 SSH 登录,题目相关的环境变量、flag 与文件都不进这个容器。
func StartRangeGateway(ctx context.Context, victim model.Victim, gateway model.RangeGateway, access model.RangeAccess) (model.Victim, model.RetVal) {
	subnet := rangeSubnet(victim, gateway.Subnet.Name)
	if subnet == nil {
		return victim, model.FailRetVal(i18n.K8S.GetError, "Subnet", gateway.Subnet.Name, errMissingSubnet)
	}
	ctx, ret := withVictimRootOwner(ctx, victim, "workloads")
	if !ret.OK {
		return victim, ret
	}
	// 跳板有自己的角色标签,拓扑节点的网络策略选不到它,策略由跳板自己那份决定。
	labels := VictimLabels(victim, map[string]string{RoleLabel: JumperPodTag})
	podName := victimResourceName("rgt", victim.ID, "gateway")

	containers := []corev1.Container{jumperContainer(access)}
	volumes := make([]corev1.Volume, 0, 2)
	if config.Env.K8S.CaptureEnabled {
		// The capture sidecar writes into the traffic directory, which has to
		// exist and belong to the capture user before the pod is created.
		if err := prepareCaptureTrafficDir(victim); err != nil {
			log.Logger.Warningf("Failed to prepare traffic directory for victim %d: %s", victim.ID, err)
		}
		containers = append(containers, captureContainer(victim, "jumper.pcap"))
		volumes = append(volumes, nfsVolume())
	}
	frpSidecar, ret := jumperFrpSidecars(ctx, victim, labels)
	if !ret.OK {
		return victim, ret
	}
	containers = append(containers, frpSidecar.Containers...)
	volumes = append(volumes, frpSidecar.Volumes...)

	pod, ret := CreatePod(ctx, CreatePodOptions{
		SubmitOnly:         true,
		Name:               podName,
		Labels:             labels,
		Containers:         containers,
		Volumes:            volumes,
		ServiceAccountName: runtimeServiceAccount(),
		Networks: []Network{{
			Interface:    gateway.Network.Name,
			IPv4:         gateway.Network.IP,
			MAC:          gateway.Network.MAC,
			CIDR:         gateway.Subnet.CIDR,
			Subnet:       subnet.Name,
			NetAttachDef: subnet.NetAttachDef.Name,
			Routes:       rangeRoutes(victim, gateway.Subnet.Name),
		}},
	})
	if !ret.OK {
		return victim, ret
	}
	if pod == nil {
		return victim, model.FailRetVal(i18n.K8S.CreateError, "Pod", podName, errMissingPodObject)
	}
	victim.Resources.UIDs[podName] = string(pod.UID)
	victim.Pods = append(victim.Pods, model.Pod{VictimID: victim.ID, Name: podName})

	if ret = createRangeGatewayPolicy(ctx, victim, gateway, frpSidecar.Endpoints); !ret.OK {
		return victim, ret
	}
	if len(frpSidecar.Endpoints) == 0 {
		// 没有 FRP 暴露时跳板靠 NodePort 给出入口。
		svcName := victimResourceName("rsvc", victim.ID, "gateway")
		service, ret := CreateService(ctx, CreateServiceOptions{
			Name:     svcName,
			Labels:   labels,
			Ports:    model.Exposes{{Port: jumperSSHPort, Protocol: "tcp", Published: jumperSSHPortName}},
			Selector: labels,
		})
		if !ret.OK {
			return victim, ret
		}
		if service == nil {
			return victim, model.FailRetVal(i18n.K8S.CreateError, "Service", svcName, errMissingServiceObject)
		}
		hostIP, ret := waitPodHostIP(ctx, podName, 30*time.Second)
		if !ret.OK {
			return victim, ret
		}
		for _, port := range service.Spec.Ports {
			victim.Endpoints = append(victim.Endpoints, model.Endpoint{
				Name:     jumperSSHPortName,
				IP:       hostIP,
				Port:     port.NodePort,
				Protocol: string(port.Protocol),
			})
		}
		victim.ExposedEndpoints = append(model.Endpoints(nil), victim.Endpoints...)
	} else {
		// frpc 与 nginx 都在跳板 Pod 里把 SSH 转发到 127.0.0.1:22,
		// 端点顺序与 nginx 的转发端口一一对应,跳板只留 frps 一个入口,不再开 NodePort。
		victim.Endpoints = append(victim.Endpoints, model.Endpoint{
			Name:     jumperSSHPortName,
			IP:       "127.0.0.1",
			Port:     jumperSSHPort,
			Protocol: "tcp",
		})
		victim.ExposedEndpoints = append(model.Endpoints(nil), frpSidecar.Endpoints...)
	}
	log.Logger.Infof(
		"Range gateway created: victim_id=%d team_id=%d pod=%s endpoints=%d",
		victim.ID, victim.TeamID.V, podName, len(victim.ExposedEndpoints),
	)
	return victim, model.SuccessRetVal()
}

// jumperFrpSidecars 给跳板注入 frpc 与 nginx 侧车,SSH 端口经 frps 对外暴露。
func jumperFrpSidecars(ctx context.Context, victim model.Victim, labels map[string]string) (frpSidecars, model.RetVal) {
	if !config.Env.K8S.Frp.On || len(config.Env.K8S.Frp.Frps) == 0 {
		return frpSidecars{}, model.SuccessRetVal()
	}
	sidecars, ret := buildFrpSidecars(victimResourceName("rfrp", victim.ID, "gateway"), []model.Endpoint{{
		Name:     jumperSSHPortName,
		IP:       "127.0.0.1",
		Port:     jumperSSHPort,
		Protocol: "tcp",
	}})
	if !ret.OK {
		return frpSidecars{}, ret
	}
	frpConfig, ret := CreateConfigMap(ctx, CreateConfigMapOptions{
		Name:   sidecars.ConfigName,
		Labels: labels,
		Data:   sidecars.ConfigData,
	})
	if !ret.OK {
		return frpSidecars{}, ret
	}
	if frpConfig == nil {
		return frpSidecars{}, model.FailRetVal(i18n.K8S.CreateError, "ConfigMap", sidecars.ConfigName, errMissingConfigMap)
	}
	return sidecars, model.SuccessRetVal()
}

// rangeSubnet 返回实例拓扑中指定网段的子网。
func rangeSubnet(victim model.Victim, name string) *model.Subnet {
	for _, subnet := range victim.Spec.NetworkPlan.Subnets {
		if subnet != nil && subnet.DefName == name {
			return subnet
		}
	}
	return nil
}

// createRangeGatewayPolicy 给玩家跳板建出站策略。
// 拓扑节点的策略按 service 选择器绑定,跳板在拓扑之外,
// 没有策略的 Pod 出站不受限制,跳板因此要自己带上放行范围。
func createRangeGatewayPolicy(ctx context.Context, victim model.Victim, gateway model.RangeGateway, frpEndpoints model.Endpoints) model.RetVal {
	labels := VictimLabels(victim, map[string]string{RoleLabel: JumperPodTag})
	selector := map[string]string{
		"victim_id": labels["victim_id"],
		RoleLabel:   JumperPodTag,
	}
	routedCIDRs := make([]string, 0)
	for _, link := range victim.Spec.Routes {
		peer := ""
		switch gateway.Subnet.Name {
		case link.From:
			peer = link.To
		case link.To:
			peer = link.From
		default:
			continue
		}
		if subnet := rangeSubnet(victim, peer); subnet != nil {
			routedCIDRs = append(routedCIDRs, subnet.CIDRBlock)
		}
	}
	peerIPs := make(map[string][]string)
	for _, podSpec := range victim.Spec.Pods {
		service := podServiceName(podSpec)
		if service == "" {
			continue
		}
		ips := make([]string, 0, len(podSpec.Networks))
		for _, network := range podSpec.Networks {
			if network.Attachment.IP != "" {
				ips = append(ips, network.Attachment.IP)
			}
		}
		if len(ips) > 0 {
			peerIPs[service] = ips
		}
	}
	// NetworkPolicy 按 Pod 生效,注入跳板的 frpc 没法靠标签躲开出站策略,
	// frps 服务器的地址要单独放行。
	egressPeers := make([]string, 0)
	for _, endpoint := range frpEndpoints {
		egressPeers = append(egressPeers, frpsPeerCIDRs(endpoint.IP)...)
	}
	_, ret := CreateNetworkPolicy(ctx, CreateNetworkPolicyOptions{
		Name:        victimResourceName("npg", victim.ID, "gateway"),
		Labels:      labels,
		Selector:    selector,
		Service:     gateway.Service,
		Policies:    victim.Spec.NetworkPolicies,
		SubnetCIDRs: []string{gateway.Subnet.CIDR},
		PeerIPs:     peerIPs,
		VPCSubnets:  vpcSubnetCIDRs(victim),
		RoutedCIDRs: routedCIDRs,
		EgressPeers: egressPeers,
	})
	return ret
}

// rangeRoutes 返回节点到对端网段的静态路由。
// 节点只连着本网段,到互通网段的流量交给本网段的网关转发;
// 集群默认路由不属于靶场,不能用它跨段。
func rangeRoutes(victim model.Victim, network string) []model.Route {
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
	for _, link := range victim.Spec.Routes {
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

// waitPodHostIP 等待 Pod 被调度到节点上,NodePort 的入口地址依赖它。
func waitPodHostIP(ctx context.Context, name string, timeout time.Duration) (string, model.RetVal) {
	deadline := time.Now().Add(timeout)
	for {
		pod, ret := GetPod(ctx, name)
		if !ret.OK {
			return "", ret
		}
		if pod.Status.HostIP != "" {
			return pod.Status.HostIP, model.SuccessRetVal()
		}
		if time.Now().After(deadline) {
			return "", model.FailRetVal(i18n.K8S.PodRunError, "Pod", name, errPodHostIPTimeout)
		}
		select {
		case <-ctx.Done():
			return "", model.FailRetVal(i18n.Common.UnknownError, "Pod", name, ctx.Err())
		case <-time.After(500 * time.Millisecond):
		}
	}
}
