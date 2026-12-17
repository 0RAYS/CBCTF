package service

import (
	"errors"
	"fmt"
	"net"
	"net/netip"
	"regexp"
	"strings"

	"github.com/compose-spec/compose-go/v2/types"

	"CBCTF/internal/i18n"
	"CBCTF/internal/model"
)

var (
	composePortNameRegex = regexp.MustCompile(`^[A-Za-z0-9_-]+$`)
	composeEnvKeyRegex   = regexp.MustCompile(`^[A-Za-z_][A-Za-z0-9_]*$`)
)

func invalidComposeYamlRetVal(err string) model.RetVal {
	return model.FailRetVal(i18n.Model.Docker.InvalidComposeYaml, "DockerCompose", "", errors.New(err))
}

// validateChallengeCompose 校验 compose 项目的网段与 service 声明。
func validateChallengeCompose(project *types.Project) model.RetVal {
	if len(project.Services) == 0 {
		return invalidComposeYamlRetVal("At least one service is required")
	}
	mode, ret := challengeMode(project)
	if !ret.OK {
		return ret
	}
	networks, ret := validateComposeNetworks(project, mode)
	if !ret.OK {
		return ret
	}
	state := newComposeServiceState()
	for _, service := range project.Services {
		if ret := validateComposeService(service, mode, networks, state); !ret.OK {
			return ret
		}
	}
	// 容器题与靶场题都要有对外端口,选手才进得去;虚拟机节点不发布端口。
	if state.openPortCount == 0 && (state.containerServiceCount > 0 || rangeChallenge(project)) {
		return invalidComposeYamlRetVal("Container challenges must expose at least one port")
	}
	return model.SuccessRetVal()
}

// prefixBroadcast 返回网段的广播地址。
func prefixBroadcast(prefix netip.Prefix) netip.Addr {
	mask := net.CIDRMask(prefix.Bits(), 32)
	addr := prefix.Masked().Addr().As4()
	for i := range addr {
		addr[i] |= ^mask[i]
	}
	return netip.AddrFrom4(addr)
}

// composeNetworks 收集 compose 项目里的网段与网关,供 service 的静态地址校验使用。
type composeNetworks struct {
	subnets  map[string]struct{}
	gateways map[string]struct{}
	cidrs    map[string]netip.Prefix
	ips      map[string]netip.Addr
}

// validateComposeNetworks 校验 compose 项目里的网段声明。
func validateComposeNetworks(project *types.Project, mode model.ChallengeMode) (composeNetworks, model.RetVal) {
	networks := composeNetworks{
		subnets:  make(map[string]struct{}),
		gateways: make(map[string]struct{}),
		cidrs:    make(map[string]netip.Prefix),
		ips:      make(map[string]netip.Addr),
	}
	for _, network := range project.Networks {
		name := strings.TrimSpace(strings.TrimPrefix(network.Name, project.Name+"_"))
		if name == "" || name == "default" {
			continue
		}
		if len(network.Ipam.Config) == 0 {
			return networks, invalidComposeYamlRetVal("Empty IPAM")
		}
		subnet := strings.TrimSpace(network.Ipam.Config[0].Subnet)
		gateway := strings.TrimSpace(network.Ipam.Config[0].Gateway)
		if subnet == "" {
			return networks, invalidComposeYamlRetVal(fmt.Sprintf("network %s subnet is required", name))
		}
		if _, ok := networks.subnets[subnet]; ok {
			return networks, invalidComposeYamlRetVal(fmt.Sprintf("network %s subnet must be unique", name))
		}
		networks.subnets[subnet] = struct{}{}
		prefix, err := netip.ParsePrefix(subnet)
		if err != nil {
			return networks, invalidComposeYamlRetVal(fmt.Sprintf("network %s subnet is invalid", name))
		}
		prefix = prefix.Masked()
		for other, otherPrefix := range networks.cidrs {
			if prefix.Overlaps(otherPrefix) {
				return networks, invalidComposeYamlRetVal(fmt.Sprintf("network %s subnet overlaps network %s", name, other))
			}
		}
		networks.cidrs[name] = prefix
		if gateway == "" {
			return networks, invalidComposeYamlRetVal(fmt.Sprintf("network %s gateway is required", name))
		}
		if _, ok := networks.gateways[gateway]; ok {
			return networks, invalidComposeYamlRetVal(fmt.Sprintf("network %s gateway must be unique", name))
		}
		networks.gateways[gateway] = struct{}{}
		gatewayAddr, err := netip.ParseAddr(gateway)
		if err != nil || !gatewayAddr.Is4() {
			return networks, invalidComposeYamlRetVal(fmt.Sprintf("network %s gateway is invalid", name))
		}
		if !prefix.Contains(gatewayAddr) {
			return networks, invalidComposeYamlRetVal(fmt.Sprintf("network %s gateway is outside subnet %s", name, subnet))
		}
		networks.ips[name] = gatewayAddr
	}
	if mode.UsesVpc() && len(networks.cidrs) == 0 {
		return networks, invalidComposeYamlRetVal(fmt.Sprintf("x-mode %s requires custom networks", mode))
	}
	if mode == model.PodMode && len(networks.cidrs) > 0 {
		return networks, invalidComposeYamlRetVal("x-mode pod does not allow custom networks")
	}
	return networks, model.SuccessRetVal()
}

// composeServiceState 收集 service 之间共享的唯一性约束与统计。
type composeServiceState struct {
	names          map[string]struct{}
	containerNames map[string]struct{}
	assignedIPs    map[string]map[string]struct{}
	assignedMACs   map[string]struct{}
	sharedPodPorts map[string]string
	// openPortCount 是所有 service 发布的端口数。
	openPortCount int
	// containerServiceCount 是非虚拟机的 service 数。
	containerServiceCount int
}

func newComposeServiceState() *composeServiceState {
	return &composeServiceState{
		names:          make(map[string]struct{}),
		containerNames: make(map[string]struct{}),
		assignedIPs:    make(map[string]map[string]struct{}),
		assignedMACs:   make(map[string]struct{}),
		sharedPodPorts: make(map[string]string),
	}
}

// validateComposeService 校验一个 service 的声明。
func validateComposeService(service types.ServiceConfig, mode model.ChallengeMode, networks composeNetworks, state *composeServiceState) model.RetVal {
	label := strings.TrimSpace(service.Name)
	if label == "" {
		return invalidComposeYamlRetVal("service name is required")
	}
	if _, ok := state.names[label]; ok {
		return invalidComposeYamlRetVal(fmt.Sprintf("service %s name must be unique", label))
	}
	state.names[label] = struct{}{}

	containerName := strings.TrimSpace(service.ContainerName)
	if containerName != "" {
		if _, ok := state.containerNames[containerName]; ok {
			return invalidComposeYamlRetVal(fmt.Sprintf("%s container_name must be unique", label))
		}
		state.containerNames[containerName] = struct{}{}
	}

	if strings.TrimSpace(service.Image) == "" {
		return model.FailRetVal(i18n.Model.Challenge.EmptyImage, "Challenge", "service="+label, nil)
	}
	kubeVirt, _ := service.Extensions[model.XKubeVirtExtension].(bool)
	if kubeVirt && !mode.UsesVpc() {
		return invalidComposeYamlRetVal(fmt.Sprintf("%s x-isvm requires x-mode vpc", label))
	}
	if ret := validateComposeFlags(service, label); !ret.OK {
		return ret
	}
	if ret := validateComposeBoot(service, label, kubeVirt); !ret.OK {
		return ret
	}
	if kubeVirt && service.MemLimit == 0 {
		return invalidComposeYamlRetVal(fmt.Sprintf("%s mem_limit is required when x-isvm is true", label))
	}
	if !kubeVirt {
		state.containerServiceCount++
		if ret := validateComposePorts(service, label, mode, state); !ret.OK {
			return ret
		}
		if ret := validateComposeEnvironment(service, label); !ret.OK {
			return ret
		}
		if ret := validateComposeVolumes(service, label); !ret.OK {
			return ret
		}
	}

	if mode.UsesVpc() && !serviceSelectsNetwork(service) {
		return invalidComposeYamlRetVal(fmt.Sprintf("%s choose a network and fill in IP after configuring custom networks", label))
	}
	if mode == model.PodMode && serviceSelectsNetwork(service) {
		return invalidComposeYamlRetVal(fmt.Sprintf("%s x-mode pod does not allow a service to select a network", label))
	}
	return validateComposeServiceNetworks(service, label, kubeVirt, mode, networks, state)
}

// validateComposeFlags 校验 service 申明的 flag。
func validateComposeFlags(service types.ServiceConfig, label string) model.RetVal {
	declared, ok := service.Extensions[model.XFlagExtension].([]model.XFlag)
	if !ok {
		return model.SuccessRetVal()
	}
	declaredNames := make(map[string]struct{})
	for _, item := range declared {
		flagName := strings.TrimSpace(item.Name)
		if flagName == "" {
			return invalidComposeYamlRetVal(fmt.Sprintf("%s x-flag name is required", label))
		}
		if _, ok := declaredNames[flagName]; ok {
			return invalidComposeYamlRetVal(fmt.Sprintf("%s x-flag name %s must be unique", label, flagName))
		}
		declaredNames[flagName] = struct{}{}
		if strings.TrimSpace(item.Value) == "" {
			return invalidComposeYamlRetVal(fmt.Sprintf("%s x-flag %s value is required", label, flagName))
		}
		if !model.IsStaticFlagValue(item.Value) {
			return invalidComposeYamlRetVal(fmt.Sprintf("%s x-flag %s only supports static flag", label, flagName))
		}
	}
	return model.SuccessRetVal()
}

// validateComposeBoot 校验 service 的启动方式。
func validateComposeBoot(service types.ServiceConfig, label string, kubeVirt bool) model.RetVal {
	boot, ok := service.Extensions[model.XBootExtension].(model.XBoot)
	if !ok {
		return model.SuccessRetVal()
	}
	bootloader := strings.TrimSpace(boot.Bootloader)
	if kubeVirt && bootloader != "" && bootloader != "bios" && bootloader != "efi" {
		return invalidComposeYamlRetVal(fmt.Sprintf("%s bootloader should be bios or efi", label))
	}
	return model.SuccessRetVal()
}

// validateComposePorts 校验 service 发布的端口。
func validateComposePorts(service types.ServiceConfig, label string, mode model.ChallengeMode, state *composeServiceState) model.RetVal {
	servicePortTargets := make(map[uint32]struct{})
	for _, port := range service.Ports {
		if port.Target == 0 {
			return invalidComposeYamlRetVal(fmt.Sprintf("%s port target is required", label))
		}
		if _, ok := servicePortTargets[port.Target]; ok {
			return invalidComposeYamlRetVal(fmt.Sprintf("%s port target must be unique within the same service", label))
		}
		servicePortTargets[port.Target] = struct{}{}
		if strings.TrimSpace(port.Published) != "" && !composePortNameRegex.MatchString(port.Published) {
			return invalidComposeYamlRetVal(fmt.Sprintf("%s port name can only contain letters, numbers, underscores, and hyphens", label))
		}
		protocol := strings.TrimSpace(port.Protocol)
		if protocol != "" && protocol != "tcp" && protocol != "udp" {
			return invalidComposeYamlRetVal(fmt.Sprintf("%s port protocol should be tcp or udp", label))
		}
		// 共享 Pod 的容器共用一套网络,端口不能重复。
		if mode == model.PodMode {
			key := fmt.Sprintf("%d/%s", port.Target, strings.ToLower(protocol))
			if other, ok := state.sharedPodPorts[key]; ok {
				return invalidComposeYamlRetVal(fmt.Sprintf("%s port %d conflicts with service %s in the shared pod", label, port.Target, other))
			}
			state.sharedPodPorts[key] = label
		}
		state.openPortCount++
	}
	return model.SuccessRetVal()
}

// validateComposeEnvironment 校验 service 的环境变量名。
func validateComposeEnvironment(service types.ServiceConfig, label string) model.RetVal {
	for key := range service.Environment {
		if strings.TrimSpace(key) == "" {
			return invalidComposeYamlRetVal(fmt.Sprintf("%s environment variable name is required", label))
		}
		if !composeEnvKeyRegex.MatchString(key) {
			return invalidComposeYamlRetVal(fmt.Sprintf("%s environment variable name format is invalid", label))
		}
	}
	return model.SuccessRetVal()
}

// validateComposeVolumes 校验 service 的卷挂载路径。
func validateComposeVolumes(service types.ServiceConfig, label string) model.RetVal {
	volumes, ok := service.Extensions[model.XVolumesExtension].([]model.XVolume)
	if !ok {
		return model.SuccessRetVal()
	}
	volumeTargets := make(map[string]struct{})
	for _, volume := range volumes {
		target := strings.TrimSpace(volume.Path)
		if target == "" {
			return invalidComposeYamlRetVal(fmt.Sprintf("%s file Flag mount path is required", label))
		}
		if _, ok := volumeTargets[target]; ok {
			return invalidComposeYamlRetVal(fmt.Sprintf("%s file Flag target must be unique within the same service", label))
		}
		volumeTargets[target] = struct{}{}
	}
	return model.SuccessRetVal()
}

// validateComposeServiceNetworks 校验 service 选择的网段与其中的静态地址。
func validateComposeServiceNetworks(service types.ServiceConfig, label string, kubeVirt bool, mode model.ChallengeMode, networks composeNetworks, state *composeServiceState) model.RetVal {
	serviceNetworkNames := make(map[string]struct{})
	for networkName, network := range service.Networks {
		// compose-go injects an implicit default network even when the YAML
		// requests the shared Pod mode. It needs no static IP configuration.
		if !mode.UsesVpc() && networkName == "default" {
			continue
		}
		if network == nil {
			return invalidComposeYamlRetVal(fmt.Sprintf("%s empty network config", label))
		}
		name := strings.TrimSpace(networkName)
		if name == "" {
			return invalidComposeYamlRetVal(fmt.Sprintf("%s network name is required", label))
		}
		if _, ok := serviceNetworkNames[name]; ok {
			return invalidComposeYamlRetVal(fmt.Sprintf("%s network cannot be selected more than once", label))
		}
		serviceNetworkNames[name] = struct{}{}
		ipv4Address := strings.TrimSpace(network.Ipv4Address)
		if ipv4Address == "" {
			return invalidComposeYamlRetVal(fmt.Sprintf("%s %s ipv4_address is required", label, name))
		}
		ip, err := netip.ParseAddr(ipv4Address)
		if err != nil || !ip.Is4() {
			return invalidComposeYamlRetVal(fmt.Sprintf("%s %s ipv4_address is invalid", label, name))
		}
		if _, ok := state.assignedIPs[name]; !ok {
			state.assignedIPs[name] = make(map[string]struct{})
		}
		if _, ok := state.assignedIPs[name][ipv4Address]; ok {
			return invalidComposeYamlRetVal(fmt.Sprintf("%s %s ipv4_address must be unique within the same network", label, name))
		}
		state.assignedIPs[name][ipv4Address] = struct{}{}
		if prefix, ok := networks.cidrs[name]; ok {
			if !prefix.Contains(ip) {
				return invalidComposeYamlRetVal(fmt.Sprintf("%s %s ipv4_address is outside subnet %s", label, name, prefix))
			}
			if gatewayAddr, ok := networks.ips[name]; ok && gatewayAddr == ip {
				return invalidComposeYamlRetVal(fmt.Sprintf("%s %s ipv4_address is the gateway address", label, name))
			}
			if ip == prefix.Masked().Addr() || ip == prefixBroadcast(prefix) {
				return invalidComposeYamlRetVal(fmt.Sprintf("%s %s ipv4_address is a reserved subnet address", label, name))
			}
		}

		macAddress := strings.TrimSpace(network.MacAddress)
		if kubeVirt && macAddress == "" {
			return invalidComposeYamlRetVal(fmt.Sprintf("%s %s mac_address is required when x-isvm is true", label, name))
		}
		if macAddress != "" {
			hw, err := net.ParseMAC(macAddress)
			if err != nil || len(hw) != 6 {
				return invalidComposeYamlRetVal(fmt.Sprintf("%s %s mac_address is invalid", label, name))
			}
			// 组播地址挂不到网关上,内核会拒绝这种 MAC。
			if hw[0]&0x01 != 0 {
				return invalidComposeYamlRetVal(fmt.Sprintf("%s %s mac_address must be a unicast address", label, name))
			}
			if _, ok := state.assignedMACs[macAddress]; ok {
				return invalidComposeYamlRetVal(fmt.Sprintf("%s %s mac_address must be unique", label, name))
			}
			state.assignedMACs[macAddress] = struct{}{}
		}
	}
	return model.SuccessRetVal()
}
