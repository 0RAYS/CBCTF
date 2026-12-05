package k8s

import (
	"context"
	"fmt"
	"maps"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"

	corev1 "k8s.io/api/core/v1"
	"k8s.io/apimachinery/pkg/api/resource"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"

	"CBCTF/internal/config"
	"CBCTF/internal/i18n"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
	"CBCTF/internal/utils"
)

func VictimLabels(victim model.Victim, tags ...map[string]string) map[string]string {
	labels := map[string]string{
		"cbctf.io/namespace": globalNamespace,
		"victim_id":          strconv.Itoa(int(victim.ID)),
		"user_id":            strconv.Itoa(int(victim.UserID.V)),
		"team_id":            strconv.Itoa(int(victim.TeamID.V)),
		"contest_id":         strconv.Itoa(int(victim.ContestID.V)),
		"challenge_id":       strconv.Itoa(int(victim.ChallengeID)),
	}
	if len(tags) > 0 {
		maps.Copy(labels, tags[0])
	}
	return labels
}

func findExposeDisplayName(exposes model.Exposes, port int32, protocol string) string {
	for _, expose := range exposes {
		if expose.Port == port && strings.EqualFold(expose.Protocol, protocol) {
			return expose.Published
		}
	}
	return ""
}

func podServiceName(podSpec model.PodSpec) string {
	if len(podSpec.Containers) > 0 {
		return podSpec.Containers[0].Name
	}
	return podSpec.Key
}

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

// StartVictim expects victim.Spec and workload pod records to be preloaded from DB.
func StartVictim(ctx context.Context, victim model.Victim, progress *RunProgress) (model.Victim, model.RetVal) {
	log.Logger.Debugf(
		"Creating victim k8s resources: victim_id=%d team_id=%d challenge_id=%d pods=%d vpc=%t frp=%t",
		victim.ID, victim.TeamID.V, victim.ChallengeID, len(victim.Pods), victim.Spec.NetworkPlan.Name != "", config.Env.K8S.Frp.Enabled,
	)
	progress.Info(
		"Creating the victim resources: %d pods, vpc=%t, frp=%t",
		len(victim.Pods), victim.Spec.NetworkPlan.Name != "", victim.Spec.FrpEnabled,
	)
	// FRP without a frps server falls back to the plain exposure path, the
	// system setting stays untouched.
	if victim.Spec.FrpEnabled && len(config.Env.K8S.Frp.Frps) == 0 {
		log.Logger.Warningf(
			"FRP is enabled but no frps server is configured, starting victim %d without FRP exposure",
			victim.ID,
		)
		progress.Warn("FRP is enabled but no frps server is configured, the victim starts without the FRP exposure")
		victim.Spec.FrpEnabled = false
	}
	labels := VictimLabels(victim, map[string]string{RoleLabel: VictimPodTag})
	victim.Resources.UIDs = make(map[string]string)
	if config.Env.K8S.Capture.Enabled {
		// The capture sidecar writes into the traffic directory, which has to
		// exist and belong to the capture user before the pods are created.
		if err := prepareCaptureTrafficDir(victim); err != nil {
			log.Logger.Warningf(
				"Failed to prepare traffic directory for victim %d: %s", victim.ID, err,
			)
			progress.Warn("Failed to prepare the traffic directory: %v", err)
		}
	}
	workloadCtx, ret := createVictimRoot(ctx, victim, "workloads")
	if !ret.OK {
		progress.Fail("Failed to create the workload root: %v", ret)
		return victim, ret
	}
	networkCtx, ret := createVictimRoot(ctx, victim, "network")
	if !ret.OK {
		progress.Fail("Failed to create the network root: %v", ret)
		return victim, ret
	}

	progress.Info("Creating the network resources")
	subnetMap, netAttachDefMap, endpoints, ret := createVictimNetworkResources(networkCtx, &victim, labels, progress)
	if !ret.OK {
		progress.Fail("Failed to create the network resources: %v", ret)
		return victim, ret
	}
	progress.Info("The network resources are created: %d subnets", len(subnetMap))
	victim.Endpoints = endpoints
	ctx = workloadCtx

	endpointsMutex := &sync.Mutex{}
	pods := append([]model.Pod(nil), victim.Pods...)
	wg := utils.NewGroup(ctx)
	for _, pod := range pods {
		wg.Go(func() error {
			ctx := wg.Context()
			progress.Info("Pod %s: creating", pod.Name)
			// In VPC mode each pod gets its own service label, so several
			// NetworkPolicies can bind to different pods.
			podLabels := make(map[string]string, len(labels)+1)
			maps.Copy(podLabels, labels)
			if serviceName := podServiceName(pod.Spec); serviceName != "" {
				podLabels[ServiceLabel] = serviceName
			}

			// The pod spec comes from the database, a pod without container is possible.
			guestAddress := false
			if len(pod.Spec.Containers) > 0 {
				guestAddress = pod.Spec.Containers[0].KubeVirt
			}

			networks := make([]Network, 0)
			for _, network := range pod.Spec.Networks {
				networks = append(networks, Network{
					Interface:    network.Attachment.Name,
					IPv4:         network.Attachment.IP,
					MAC:          network.Attachment.MAC,
					CIDR:         network.Definition.CIDR,
					Gateway:      network.Definition.Gateway,
					Subnet:       subnetMap[network.Definition.Name].Name,
					NetAttachDef: netAttachDefMap[network.Definition.Name].Name,
					Routes:       peerRoutes(victim, network.Definition.Name),
					GuestAddress: guestAddress,
				})
			}

			// In VPC mode a pod carries a single container.
			if victim.Spec.NetworkPlan.Name != "" && guestAddress {
				container := pod.Spec.Containers[0]
				vm, ret := CreateVM(ctx, CreateVMOptions{
					SubmitOnly:  true,
					Name:        pod.Name,
					Labels:      podLabels,
					Image:       container.Image,
					Bootloader:  container.Bootloader,
					SecureBoot:  container.SecureBoot,
					CPUMillis:   container.Resources.CPUMillis,
					MemoryBytes: container.Resources.MemoryBytes,
					UserData:    container.UserData,
					Networks:    networks,
				})
				if !ret.OK {
					return ret.AsError()
				}
				if vm == nil {
					return model.FailRetVal(i18n.K8S.VirtualMachine.CreateError, "VirtualMachine", pod.Name, errMissingVMObject).AsError()
				}
				endpointsMutex.Lock()
				victim.Resources.UIDs[pod.Name] = string(vm.UID)
				endpointsMutex.Unlock()
				log.Logger.Debugf("Created victim vm: victim_id=%d vm=%s", victim.ID, pod.Name)
				progress.Info("Pod %s: the virtual machine is created", pod.Name)
				return nil
			}
			capture := captureContainer(victim, fmt.Sprintf("pod-%s.pcap", pod.Name))
			var containers []corev1.Container
			var volumes []corev1.Volume
			if config.Env.K8S.Capture.Enabled {
				containers = append(containers, capture)
				volumes = append(volumes, corev1.Volume{
					Name: nfsVolumeName,
					PersistentVolumeClaim: &corev1.PersistentVolumeClaimVolumeSource{
						ClaimName: nfsVolumeClaim,
					},
				})
			}
			fileData, fileMounts := challengeFileMounts(pod.Spec.Containers)
			for containerIndex, container := range pod.Spec.Containers {
				envs := make([]corev1.EnvVar, 0, len(container.Environment))
				for key, value := range container.Environment {
					envs = append(envs, corev1.EnvVar{Name: key, Value: value})
				}

				ports := make([]corev1.ContainerPort, 0, len(container.Exposes))
				for _, p := range container.Exposes {
					ports = append(ports, corev1.ContainerPort{ContainerPort: p.Port})
				}

				limit := make(corev1.ResourceList)
				if container.Resources.CPUMillis > 0 {
					limit[corev1.ResourceCPU] = resource.MustParse(strconv.FormatInt(container.Resources.CPUMillis, 10) + "m")
				}
				if container.Resources.MemoryBytes > 0 {
					limit[corev1.ResourceMemory] = resource.MustParse(strconv.FormatInt(container.Resources.MemoryBytes, 10))
				}

				tmp := corev1.Container{
					Name:            container.Name,
					Image:           container.Image,
					ImagePullPolicy: corev1.PullIfNotPresent,
					Env:             envs,
					Ports:           ports,
					VolumeMounts:    fileMounts[containerIndex],
					Resources: corev1.ResourceRequirements{
						Limits:   limit,
						Requests: workloadRequests(limit),
					},
				}
				if len(container.Command) > 0 {
					tmp.Command = container.Command
				}
				if container.WorkingDir != "" {
					tmp.WorkingDir = container.WorkingDir
				}
				containers = append(containers, tmp)
			}
			if len(fileData) > 0 {
				cmName := victimResourceName("vol", victim.ID, pod.Spec.Key)
				cm, ret := CreateConfigMap(ctx, CreateConfigMapOptions{
					Name: cmName, Labels: labels, Data: fileData,
				})
				if !ret.OK {
					return ret.AsError()
				}
				if cm == nil {
					return model.FailRetVal(i18n.K8S.ConfigMap.CreateError, "ConfigMap", cmName, errMissingConfigMap).AsError()
				}
				volumes = append(volumes, corev1.Volume{Name: "challenge-files", ConfigMap: &corev1.ConfigMapVolumeSource{Name: cm.Name}})
			}

			pOptions := CreatePodOptions{
				SubmitOnly:         true,
				Name:               pod.Name,
				Labels:             podLabels,
				Networks:           networks,
				Containers:         containers,
				Volumes:            volumes,
				ServiceAccountName: runtimeServiceAccount(),
			}

			p, ret := CreatePod(ctx, pOptions)
			if !ret.OK {
				return ret.AsError()
			}
			if p == nil {
				return model.FailRetVal(i18n.K8S.Pod.CreateError, "Pod", pod.Name, errMissingPodObject).AsError()
			}
			endpointsMutex.Lock()
			victim.Resources.UIDs[pod.Name] = string(p.UID)
			endpointsMutex.Unlock()

			if len(pod.Spec.ServicePorts) > 0 {
				serviceName := victimResourceName("svc", victim.ID, pod.Spec.Key)
				service, ret := CreateService(ctx, CreateServiceOptions{
					ClusterIP: victim.Spec.FrpEnabled,
					Name:      serviceName,
					Ports:     pod.Spec.ServicePorts,
					Labels:    labels,
					Selector:  podLabels,
				})
				if !ret.OK {
					return ret.AsError()
				}
				if service == nil {
					return model.FailRetVal(i18n.K8S.Service.CreateError, "Service", serviceName, errMissingServiceObject).AsError()
				}
				endpointsMutex.Lock()
				for _, port := range service.Spec.Ports {
					endpoint := model.Endpoint{
						Name:     findExposeDisplayName(pod.Spec.ServicePorts, port.Port, string(port.Protocol)),
						IP:       p.Status.HostIP,
						Port:     port.NodePort,
						Protocol: string(port.Protocol),
					}
					if victim.Spec.FrpEnabled {
						endpoint.IP, endpoint.Port = service.Spec.ClusterIP, port.Port
					} else {
						victim.Resources.NodePorts = append(victim.Resources.NodePorts, model.NodePortEndpoint{PodName: pod.Name, Endpoint: endpoint})
						continue
					}
					if !slices.ContainsFunc(victim.Endpoints, func(e model.Endpoint) bool {
						return e.IP == endpoint.IP && e.Port == endpoint.Port && strings.EqualFold(e.Protocol, endpoint.Protocol)
					}) {
						victim.Endpoints = append(victim.Endpoints, endpoint)
					}
				}
				endpointsMutex.Unlock()
			}

			log.Logger.Debugf("Created victim pod: victim_id=%d pod=%s", victim.ID, pod.Name)
			progress.Info("Pod %s: created", pod.Name)
			return nil
		})
	}

	if err := wg.Wait(); err != nil {
		progress.Fail("Failed to create the pods: %v", err)
		return victim, model.FailRetVal(i18n.Common.UnknownError, "Victim", fmt.Sprintf("victim_id=%d", victim.ID), err)
	}

	victim.Resources.NetworkPlan = victim.Spec.NetworkPlan
	victim.Resources.PodNames = make([]string, 0, len(pods))
	for _, pod := range pods {
		victim.Resources.PodNames = append(victim.Resources.PodNames, pod.Name)
	}
	victim.ExposedEndpoints = append(model.Endpoints(nil), victim.Endpoints...)
	if victim.Spec.FrpEnabled {
		progress.Info("Setting up the FRP exposure")
		frpVictim, ret := AddFrpc(ctx, victim)
		if !ret.OK {
			progress.Fail("Failed to set up the FRP exposure: %v", ret)
			return frpVictim, ret
		}
	}

	log.Logger.Debugf("Victim k8s resources created: victim_id=%d pods=%d endpoints=%d", victim.ID, len(victim.Resources.PodNames), len(victim.ExposedEndpoints))
	progress.Info("The victim resources are created: %d pods, %d endpoints", len(victim.Resources.PodNames), len(victim.ExposedEndpoints))
	return victim, model.SuccessRetVal()
}

// vpcSubnetCIDRs 返回实例 VPC 的全部网段。
// 拓扑里的网段也在网段规划里，同样算 VPC 内部。
func vpcSubnetCIDRs(victim model.Victim) []string {
	cidrs := make([]string, 0)
	appendCIDR := func(cidr string) {
		if cidr != "" && !slices.Contains(cidrs, cidr) {
			cidrs = append(cidrs, cidr)
		}
	}
	for _, podSpec := range victim.Spec.Pods {
		for _, network := range podSpec.Networks {
			appendCIDR(network.Definition.CIDR)
		}
	}
	for _, subnet := range victim.Spec.NetworkPlan.Subnets {
		if subnet != nil {
			appendCIDR(subnet.CIDRBlock)
		}
	}
	return cidrs
}

func createVictimNetworkResources(
	ctx context.Context,
	victim *model.Victim,
	labels map[string]string,
	progress *RunProgress,
) (map[string]*model.Subnet, map[string]*model.NetAttachDef, model.Endpoints, model.RetVal) {
	subnetMap := make(map[string]*model.Subnet)
	netAttachDefMap := make(map[string]*model.NetAttachDef)
	endpoints := make(model.Endpoints, 0)
	wg := utils.NewGroup(ctx)

	// 题目 VPC 的网段不计入集群外部范围，VPC 内的容器按互通规则放行。
	vpcSubnets := vpcSubnetCIDRs(*victim)

	createNetworkPolicy := func(selector map[string]string, service string, subnetCIDRs []string, peerIPs map[string][]string, routedCIDRs []string) error {
		name := victimResourceName("np", victim.ID, selector[ServiceLabel])
		_, ret := CreateNetworkPolicy(wg.Context(), CreateNetworkPolicyOptions{
			Name:        name,
			Labels:      selector,
			Selector:    selector,
			Service:     service,
			Policies:    victim.Spec.NetworkPolicies,
			SubnetCIDRs: subnetCIDRs,
			PeerIPs:     peerIPs,
			VPCSubnets:  vpcSubnets,
			RoutedCIDRs: routedCIDRs,
		})
		if !ret.OK {
			return ret.AsError()
		}
		log.Logger.Debugf("Created victim network policy: victim_id=%d network_policy=%s", victim.ID, name)
		return nil
	}

	if victim.Spec.SharedPod {
		// 共享 Pod 网络下所有容器共用一个 Pod，出站策略取所有条目的并集。
		// 所在网段始终放行，否则同网段的容器互相不可达。
		subnetCIDRs := make([]string, 0)
		for _, podSpec := range victim.Spec.Pods {
			for _, network := range podSpec.Networks {
				if network.Definition.CIDR != "" {
					subnetCIDRs = append(subnetCIDRs, network.Definition.CIDR)
				}
			}
		}
		wg.Go(func() error {
			return createNetworkPolicy(labels, "", subnetCIDRs, nil, nil)
		})
	} else {
		subnetCIDRByName := make(map[string]string)
		for _, subnet := range victim.Spec.NetworkPlan.Subnets {
			if subnet != nil && subnet.CIDRBlock != "" {
				subnetCIDRByName[subnet.DefName] = subnet.CIDRBlock
			}
		}
		for _, podSpec := range victim.Spec.Pods {
			serviceName := podServiceName(podSpec)
			matchLabels := make(map[string]string, len(labels)+1)
			maps.Copy(matchLabels, labels)
			if serviceName != "" {
				matchLabels[ServiceLabel] = serviceName
			}
			// 同网段的容器默认互通，所在网段始终放行。
			subnetCIDRs := make([]string, 0, len(podSpec.Networks))
			for _, network := range podSpec.Networks {
				if network.Definition.CIDR != "" {
					subnetCIDRs = append(subnetCIDRs, network.Definition.CIDR)
				}
			}
			// 声明为三层互通的网段同样放行，否则路由建立起来也走不通。
			routedCIDRs := make([]string, 0)
			for _, network := range podSpec.Networks {
				for _, link := range victim.Spec.Peers {
					peer := link.From
					switch network.Definition.Name {
					case link.From:
						peer = link.To
					case link.To:
					default:
						continue
					}
					if cidr := subnetCIDRByName[peer]; cidr != "" && !slices.Contains(subnetCIDRs, cidr) {
						routedCIDRs = append(routedCIDRs, cidr)
					}
				}
			}
			peerIPs := make(map[string][]string)
			for _, peerSpec := range victim.Spec.Pods {
				peerService := podServiceName(peerSpec)
				if peerService == "" || peerService == serviceName {
					continue
				}
				ips := make([]string, 0, len(peerSpec.Networks))
				for _, network := range peerSpec.Networks {
					if network.Attachment.IP != "" {
						ips = append(ips, network.Attachment.IP)
					}
				}
				if len(ips) == 0 {
					continue
				}
				peerIPs[peerService] = ips
			}
			wg.Go(func() error {
				return createNetworkPolicy(matchLabels, serviceName, subnetCIDRs, peerIPs, routedCIDRs)
			})
		}
	}

	if victim.Spec.NetworkPlan.Name == "" {
		if err := wg.Wait(); err != nil {
			return nil, nil, nil, model.FailRetVal(i18n.Common.UnknownError, "VictimNetwork", fmt.Sprintf("victim_id=%d", victim.ID), err)
		}
		return subnetMap, netAttachDefMap, endpoints, model.SuccessRetVal()
	}

	progress.Info("VPC %s: creating", victim.Spec.NetworkPlan.Name)
	vpc, ret := CreateVPC(ctx, CreateVPCOptions{
		Name:   victim.Spec.NetworkPlan.Name,
		Labels: labels,
	})
	if !ret.OK {
		_ = wg.Wait()
		return nil, nil, nil, ret
	}
	if vpc == nil {
		_ = wg.Wait()
		return nil, nil, nil, model.FailRetVal(i18n.K8S.VPC.CreateError, "VPC", victim.Spec.NetworkPlan.Name, errMissingVPCObject)
	}
	subnetCtx := withResourceOwner(wg.Context(), metav1.OwnerReference{APIVersion: "kubeovn.io/v1", Kind: "Vpc", Name: vpc.Name, UID: vpc.UID})

	for _, subnet := range victim.Spec.NetworkPlan.Subnets {
		if subnet == nil {
			continue
		}
		subnetMap[subnet.DefName] = subnet
		netAttachDefMap[subnet.DefName] = subnet.NetAttachDef

		wg.Go(func() error {
			ctx := wg.Context()
			_, ret := CreateNetAttachDef(ctx, CreateNetAttachDefOptions{
				Name:   subnet.NetAttachDef.Name,
				Labels: labels,
			})
			if !ret.OK {
				return ret.AsError()
			}
			log.Logger.Debugf("Created victim net attach def: victim_id=%d net_attach_def=%s", victim.ID, subnet.NetAttachDef.Name)
			return nil
		})

		wg.Go(func() error {
			_, ret := CreateSubnet(subnetCtx, CreateSubnetOptions{
				Name:         subnet.Name,
				Labels:       labels,
				VPC:          victim.Spec.NetworkPlan.Name,
				CIDR:         subnet.CIDRBlock,
				Gateway:      subnet.Gateway,
				ExcludeIPs:   subnet.ExcludeIps,
				NetAttachDef: subnet.NetAttachDef.Name,
			})
			if !ret.OK {
				return ret.AsError()
			}
			log.Logger.Debugf("Created victim subnet: victim_id=%d subnet=%s", victim.ID, subnet.Name)
			progress.Info("Subnet %s: created", subnet.Name)
			return nil
		})
	}

	if err := wg.Wait(); err != nil {
		return nil, nil, nil, model.FailRetVal(i18n.Common.UnknownError, "VictimNetwork", fmt.Sprintf("victim_id=%d", victim.ID), err)
	}

	return subnetMap, netAttachDefMap, endpoints, model.SuccessRetVal()
}

func StopVictim(ctx context.Context, victim model.Victim, progress *RunProgress) model.RetVal {
	log.Logger.Debugf(
		"Deleting victim k8s resources: victim_id=%d team_id=%d challenge_id=%d exposed_endpoints=%d",
		victim.ID, victim.TeamID.V, victim.ChallengeID, len(victim.ExposedEndpoints),
	)
	progress.Info("Deleting the victim resources: %d pods, %d endpoints", len(victim.Pods), len(victim.ExposedEndpoints))
	batch := model.NewBatch(len(victim.Spec.NetworkPlan.Subnets) + len(victim.ExposedEndpoints) + 1)
	ret := deleteVictimWorkloads(ctx, victim, batch, progress)
	// The reserved FRPS ports and the VPC outlive the workload tree, a failed
	// cleanup must not block them for the rest of the contest.
	releaseVictimResources(ctx, victim, batch, progress)
	result := batch.Result(ctx)
	if !ret.OK {
		progress.Fail("Failed to delete the workloads: %v", ret)
		return ret
	}
	if result.OK {
		log.Logger.Debugf("Deleted victim k8s resources: victim_id=%d", victim.ID)
		progress.Info("The victim resources are deleted")
	} else {
		log.Logger.Warningf("Victim k8s cleanup incomplete: victim_id=%d error=%v", victim.ID, result)
		progress.Warn("The cleanup is incomplete: %d of %d steps failed", batch.Failed, batch.Requested)
	}
	return result
}

// deleteVictimWorkloads 删除靶机的工作负载与网段资源。
func deleteVictimWorkloads(ctx context.Context, victim model.Victim, batch *model.BatchResult, progress *RunProgress) model.RetVal {
	// The workload tree goes first, the network tree stays until every
	// workload (including FRP/capture sidecars) has disappeared.
	if err := deleteVictimRoot(ctx, victim, "workloads"); err != nil {
		return model.FailRetVal(i18n.K8S.Victim.DeleteError, "Victim", fmt.Sprintf("victim_id=%d", victim.ID), err)
	}
	progress.Info("Waiting for the pods to disappear")
	if ret := WaitVictimPodsDeleted(ctx, victim); !ret.OK {
		return ret
	}
	progress.Info("The pods are gone")
	if err := deleteVictimRoot(ctx, victim, "network"); err != nil {
		return model.FailRetVal(i18n.K8S.VictimNetwork.DeleteError, "VictimNetwork", fmt.Sprintf("victim_id=%d", victim.ID), err)
	}
	for _, subnet := range victim.Spec.NetworkPlan.Subnets {
		if ctx.Err() != nil {
			return batch.Result(ctx)
		}
		if subnet != nil {
			progress.Info("Subnet %s: deleting the allocated addresses", subnet.Name)
			ret := DeleteIPCollection(ctx, map[string]string{"ovn.kubernetes.io/subnet": subnet.Name})
			batch.Record(subnet.Name, "delete_subnet_ips", ret)
			if !ret.OK {
				progress.Fail("Subnet %s: failed to delete the allocated addresses: %v", subnet.Name, ret)
			}
		} else {
			batch.Skip("", "no_subnet")
		}
	}
	if batch.Failed > 0 {
		return batch.Result(ctx)
	}
	return model.SuccessRetVal()
}

// releaseVictimResources 释放靶机占用的 VPC 与 FRPS 端口。
func releaseVictimResources(ctx context.Context, victim model.Victim, batch *model.BatchResult, progress *RunProgress) {
	if victim.Spec.NetworkPlan.Name == "" {
		batch.Skip("", "no_vpc")
	} else if err := deleteVictimVPC(ctx, victim); err != nil {
		log.Logger.Warningf("Failed to delete victim VPC: victim_id=%d vpc=%s error=%v", victim.ID, victim.Spec.NetworkPlan.Name, err)
		batch.Fail(victim.Spec.NetworkPlan.Name, "delete_vpc", model.FailRetVal(i18n.K8S.VPC.DeleteError, "VPC", victim.Spec.NetworkPlan.Name, err))
		progress.Fail("VPC %s: failed to delete: %v", victim.Spec.NetworkPlan.Name, err)
	} else {
		batch.Success(victim.Spec.NetworkPlan.Name, "delete_vpc")
		progress.Info("VPC %s: deleted", victim.Spec.NetworkPlan.Name)
	}
	released := releaseFrpsEndpoints(victim.ExposedEndpoints)
	for index, endpoint := range victim.ExposedEndpoints {
		key := fmt.Sprintf("%s:%d/%s", endpoint.IP, endpoint.Port, endpoint.Protocol)
		batch.Record(key, "release_frps_port", released[index])
		if released[index].OK {
			progress.Info("FRPS port %s: released", key)
		} else {
			progress.Fail("FRPS port %s: failed to release: %v", key, released[index])
		}
	}
}

func WaitVictimPodsDeleted(ctx context.Context, victim model.Victim) model.RetVal {
	labels := VictimIdentityLabels(victim)
	ticker := time.NewTicker(500 * time.Millisecond)
	defer ticker.Stop()
	for {
		podList, ret := ListPods(ctx, labels)
		if !ret.OK {
			return ret
		}
		vmsGone := true
		for _, pod := range victim.Pods {
			if len(pod.Spec.Containers) == 0 || !pod.Spec.Containers[0].KubeVirt {
				continue
			}
			vm, err := cachedVM(ctx, pod.Name)
			if err != nil {
				return model.FailRetVal(i18n.K8S.VirtualMachine.GetError, "VirtualMachine", pod.Name, err)
			}
			if vm != nil {
				vmsGone = false
			} else {
				_, ret := GetVM(ctx, pod.Name)
				if !ret.OK && ret.Msg != i18n.K8S.VirtualMachine.NotFound {
					return ret
				}
				if ret.OK {
					vmsGone = false
				}
			}
		}
		if len(podList.Items) == 0 && vmsGone {
			// The instance object can be gone while the instance still terminates.
			vmis, err := listVMIs(ctx, labels)
			if err != nil {
				return model.FailRetVal(i18n.K8S.VirtualMachineInstance.GetError, "VirtualMachineInstance", fmt.Sprintf("victim_id=%d", victim.ID), err)
			}
			if len(vmis) == 0 {
				// Cache absence alone cannot prove deletion after a recent create.
				direct, ret := listPodsDirect(ctx, labels)
				if !ret.OK {
					return ret
				}
				if len(direct.Items) == 0 {
					return model.SuccessRetVal()
				}
			}
		}
		select {
		case <-ctx.Done():
			return model.FailRetVal(i18n.Common.UnknownError, "Victim", fmt.Sprintf("victim_id=%d", victim.ID), ctx.Err())
		case <-ticker.C:
		}
	}
}
