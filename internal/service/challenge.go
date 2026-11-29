package service

import (
	"database/sql"
	"errors"
	"fmt"
	"net"
	"net/netip"
	"regexp"
	"slices"
	"strings"
	"time"

	"github.com/compose-spec/compose-go/v2/types"
	"gorm.io/gorm"

	"CBCTF/internal/config"
	"CBCTF/internal/db"
	"CBCTF/internal/dto"
	"CBCTF/internal/i18n"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
	"CBCTF/internal/utils"
)

var (
	composePortNameRegex = regexp.MustCompile(`^[A-Za-z0-9_-]+$`)
	composeEnvKeyRegex   = regexp.MustCompile(`^[A-Za-z_][A-Za-z0-9_]*$`)
)

func invalidComposeYamlRetVal(err string) model.RetVal {
	return model.FailRetVal(i18n.Model.Docker.InvalidComposeYaml, "DockerCompose", "", errors.New(err))
}

// challengeMode 读取 compose 顶层声明的题目形态。
func challengeMode(project *types.Project) (model.ChallengeMode, model.RetVal) {
	value, ok := project.Extensions[model.XModeExtension].(string)
	if !ok || strings.TrimSpace(value) == "" {
		return "", invalidComposeYamlRetVal("x-mode is required")
	}
	mode := model.ChallengeMode(strings.TrimSpace(value))
	switch mode {
	case model.PodMode, model.VPCMode, model.VMMode:
		return mode, model.SuccessRetVal()
	}
	return "", invalidComposeYamlRetVal(fmt.Sprintf("x-mode %s should be pod, vpc or vm", value))
}

func validateChallengeCompose(project *types.Project) model.RetVal {
	if len(project.Services) == 0 {
		return invalidComposeYamlRetVal("At least one service is required")
	}
	mode, ret := challengeMode(project)
	if !ret.OK {
		return ret
	}

	networkSubnets := make(map[string]struct{})
	networkGateways := make(map[string]struct{})
	networkCIDRs := make(map[string]netip.Prefix)
	networkGatewayIPs := make(map[string]netip.Addr)
	for _, network := range project.Networks {
		name := strings.TrimSpace(strings.TrimPrefix(network.Name, project.Name+"_"))
		if name == "" || name == "default" {
			continue
		}
		if len(network.Ipam.Config) == 0 {
			return invalidComposeYamlRetVal("Empty IPAM")
		}
		subnet := strings.TrimSpace(network.Ipam.Config[0].Subnet)
		gateway := strings.TrimSpace(network.Ipam.Config[0].Gateway)
		if subnet == "" {
			return invalidComposeYamlRetVal(fmt.Sprintf("network %s subnet is required", name))
		}
		if _, ok := networkSubnets[subnet]; ok {
			return invalidComposeYamlRetVal(fmt.Sprintf("network %s subnet must be unique", name))
		}
		networkSubnets[subnet] = struct{}{}
		prefix, err := netip.ParsePrefix(subnet)
		if err != nil {
			return invalidComposeYamlRetVal(fmt.Sprintf("network %s subnet is invalid", name))
		}
		prefix = prefix.Masked()
		for other, otherPrefix := range networkCIDRs {
			if prefix.Overlaps(otherPrefix) {
				return invalidComposeYamlRetVal(fmt.Sprintf("network %s subnet overlaps network %s", name, other))
			}
		}
		networkCIDRs[name] = prefix
		if gateway == "" {
			return invalidComposeYamlRetVal(fmt.Sprintf("network %s gateway is required", name))
		}
		if _, ok := networkGateways[gateway]; ok {
			return invalidComposeYamlRetVal(fmt.Sprintf("network %s gateway must be unique", name))
		}
		networkGateways[gateway] = struct{}{}
		gatewayAddr, err := netip.ParseAddr(gateway)
		if err != nil || !gatewayAddr.Is4() {
			return invalidComposeYamlRetVal(fmt.Sprintf("network %s gateway is invalid", name))
		}
		if !prefix.Contains(gatewayAddr) {
			return invalidComposeYamlRetVal(fmt.Sprintf("network %s gateway is outside subnet %s", name, subnet))
		}
		networkGatewayIPs[name] = gatewayAddr
	}
	if mode.UsesVpc() && len(networkCIDRs) == 0 {
		return invalidComposeYamlRetVal(fmt.Sprintf("x-mode %s requires custom networks", mode))
	}
	if mode == model.PodMode && len(networkCIDRs) > 0 && !rangeChallenge(project) {
		return invalidComposeYamlRetVal("x-mode pod does not allow custom networks")
	}

	serviceNames := make(map[string]struct{})
	containerNames := make(map[string]struct{})
	nonKubeVirtServiceCount := 0
	openPortCount := 0
	assignedIPs := make(map[string]map[string]struct{})
	assignedMACs := make(map[string]struct{})
	sharedPodPorts := make(map[string]string)
	gatewayKey := rangeGatewayKey(project)

	for _, service := range project.Services {
		name := strings.TrimSpace(service.Name)
		if name == "" {
			return invalidComposeYamlRetVal("service name is required")
		}
		if _, ok := serviceNames[name]; ok {
			return invalidComposeYamlRetVal(fmt.Sprintf("service %s name must be unique", name))
		}
		serviceNames[name] = struct{}{}
		label := name

		containerName := strings.TrimSpace(service.ContainerName)
		if containerName != "" {
			if _, ok := containerNames[containerName]; ok {
				return invalidComposeYamlRetVal(fmt.Sprintf("%s container_name must be unique", label))
			}
			containerNames[containerName] = struct{}{}
		}

		if strings.TrimSpace(service.Image) == "" {
			return model.FailRetVal(i18n.Model.Challenge.EmptyImage, "Challenge", "service="+label, nil)
		}
		kubeVirt, _ := service.Extensions[model.XKubeVirtExtension].(bool)
		isGateway := name == gatewayKey
		if kubeVirt && !mode.UsesVpc() {
			return invalidComposeYamlRetVal(fmt.Sprintf("%s x-kubevirt requires x-mode vpc or vm", label))
		}
		if mode.UsesVm() && !isGateway && !kubeVirt {
			return invalidComposeYamlRetVal(fmt.Sprintf("%s x-mode vm requires x-kubevirt: true", label))
		}
		if _, ok := service.Extensions[model.XRoleExtension]; ok && !rangeChallenge(project) {
			return invalidComposeYamlRetVal(fmt.Sprintf("%s x-role requires an x-range topology", label))
		}
		if declared, ok := service.Extensions[model.XFlagExtension].([]model.XFlag); ok {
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
		}
		if boot, ok := service.Extensions[model.XBootExtension].(model.XBoot); ok {
			bootloader := strings.TrimSpace(boot.Bootloader)
			if kubeVirt && bootloader != "" && bootloader != "bios" && bootloader != "efi" {
				return invalidComposeYamlRetVal(fmt.Sprintf("%s bootloader should be bios or efi", label))
			}
		}
		if kubeVirt && service.MemLimit == 0 {
			return invalidComposeYamlRetVal(fmt.Sprintf("%s mem_limit is required when x-kubevirt is true", label))
		}
		if !kubeVirt {
			nonKubeVirtServiceCount++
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
				if mode == model.PodMode && !isGateway {
					key := fmt.Sprintf("%d/%s", port.Target, strings.ToLower(protocol))
					if other, ok := sharedPodPorts[key]; ok {
						return invalidComposeYamlRetVal(fmt.Sprintf("%s port %d conflicts with service %s in the shared pod", label, port.Target, other))
					}
					sharedPodPorts[key] = label
				}
				openPortCount++
			}

			for key := range service.Environment {
				if strings.TrimSpace(key) == "" {
					return invalidComposeYamlRetVal(fmt.Sprintf("%s environment variable name is required", label))
				}
				if !composeEnvKeyRegex.MatchString(key) {
					return invalidComposeYamlRetVal(fmt.Sprintf("%s environment variable name format is invalid", label))
				}
			}

			volumeTargets := make(map[string]struct{})
			if volumes, ok := service.Extensions[model.XVolumesExtension].([]model.XVolume); ok {
				for _, volume := range volumes {
					target := strings.TrimSpace(volume.Path)
					if target == "" {
						return invalidComposeYamlRetVal(fmt.Sprintf("%s file Flag mount path is required", label))
					}
					if _, ok = volumeTargets[target]; ok {
						return invalidComposeYamlRetVal(fmt.Sprintf("%s file Flag target must be unique within the same service", label))
					}
					volumeTargets[target] = struct{}{}
				}
			}
		}

		if mode.UsesVpc() && !serviceSelectsNetwork(service) {
			return invalidComposeYamlRetVal(fmt.Sprintf("%s choose a network and fill in IP after configuring custom networks", label))
		}
		if mode == model.PodMode && !isGateway && serviceSelectsNetwork(service) {
			return invalidComposeYamlRetVal(fmt.Sprintf("%s x-mode pod does not allow a service to select a network", label))
		}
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
			name = strings.TrimSpace(networkName)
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
			if _, ok := assignedIPs[name]; !ok {
				assignedIPs[name] = make(map[string]struct{})
			}
			if _, ok := assignedIPs[name][ipv4Address]; ok {
				return invalidComposeYamlRetVal(fmt.Sprintf("%s %s ipv4_address must be unique within the same network", label, name))
			}
			assignedIPs[name][ipv4Address] = struct{}{}
			if prefix, ok := networkCIDRs[name]; ok {
				if !prefix.Contains(ip) {
					return invalidComposeYamlRetVal(fmt.Sprintf("%s %s ipv4_address is outside subnet %s", label, name, prefix))
				}
				if gatewayAddr, ok := networkGatewayIPs[name]; ok && gatewayAddr == ip {
					return invalidComposeYamlRetVal(fmt.Sprintf("%s %s ipv4_address is the gateway address", label, name))
				}
				if ip == prefix.Masked().Addr() || ip == prefixBroadcast(prefix) {
					return invalidComposeYamlRetVal(fmt.Sprintf("%s %s ipv4_address is a reserved subnet address", label, name))
				}
			}

			macAddress := strings.TrimSpace(network.MacAddress)
			if kubeVirt && macAddress == "" {
				return invalidComposeYamlRetVal(fmt.Sprintf("%s %s mac_address is required when x-kubevirt is true", label, name))
			}
			if macAddress != "" {
				if _, err := net.ParseMAC(macAddress); err != nil {
					return invalidComposeYamlRetVal(fmt.Sprintf("%s %s mac_address is invalid", label, name))
				}
				if _, ok := assignedMACs[macAddress]; ok {
					return invalidComposeYamlRetVal(fmt.Sprintf("%s %s mac_address must be unique", label, name))
				}
				assignedMACs[macAddress] = struct{}{}
			}
		}
	}

	// 靶场题的网络节点可以没有对外端口,选手只通过玩家网关接入。
	if nonKubeVirtServiceCount > 0 && openPortCount == 0 && !rangeChallenge(project) {
		return invalidComposeYamlRetVal("Container challenges must expose at least one port")
	}
	return model.SuccessRetVal()
}

func buildChallengeTemplate(dockerCompose string) (model.ChallengeTemplate, []model.ChallengeFlag, *model.RangeConfig, model.RetVal) {
	prefix := utils.RandHexStr(10)
	raw, err := utils.ParseComposeYaml(dockerCompose)
	if err != nil {
		log.Logger.Warningf("Failed to parse DockerCompose: %v", err)
		return model.ChallengeTemplate{}, nil, nil, model.FailRetVal(i18n.Common.UnknownError, "ChallengeTemplate", "", err)
	}
	if err := fillPlatformContainerImages(raw); err != nil {
		return model.ChallengeTemplate{}, nil, nil, model.FailRetVal(i18n.Model.Challenge.EmptyImage, "Challenge", "gateway", err)
	}
	project, err := utils.LoadComposeProject(raw, prefix, map[string]any{
		model.XVolumesExtension:    []model.XVolume{},
		model.XKubeVirtExtension:   false,
		model.XBootExtension:       model.XBoot{},
		model.XCloudInitExtension:  model.XCloudInit{},
		model.XRangeExtension:      model.XRange{},
		model.XRoleExtension:       "",
		model.XFlagExtension:       []model.XFlag{},
		model.XModeExtension:       "",
	})
	if err != nil {
		log.Logger.Warningf("Failed to load DockerCompose: %v", err)
		return model.ChallengeTemplate{}, nil, nil, model.FailRetVal(i18n.Common.UnknownError, "ChallengeTemplate", "", err)
	}
	mode, ret := challengeMode(project)
	if !ret.OK {
		return model.ChallengeTemplate{}, nil, nil, ret
	}
	if ret := validateChallengeCompose(project); !ret.OK {
		return model.ChallengeTemplate{}, nil, nil, ret
	}
	rangeConfig, ret := parseRangeTopology(project)
	if !ret.OK {
		return model.ChallengeTemplate{}, nil, nil, ret
	}
	networkDefinitions, ret := parseChallengeNetworks(project.Networks, prefix+"_")
	if !ret.OK {
		return model.ChallengeTemplate{}, nil, nil, ret
	}

	template := model.ChallengeTemplate{
		Mode: mode,
		Pods: make([]model.ChallengePodTemplate, 0, len(project.Services)),
	}
	flagOptions := make([]model.ChallengeFlag, 0)
	for _, app := range project.Services {
		name := app.Name
		if app.ContainerName != "" {
			name = app.ContainerName
		}
		if app.Image == "" {
			return model.ChallengeTemplate{}, nil, nil, model.FailRetVal(i18n.Model.Challenge.EmptyImage, "Challenge", "service="+name, nil)
		}
		containerKey := strings.ToLower(name)
		podKey := containerKey
		environment := make(map[string]string)
		for k, v := range app.Environment {
			if !strings.HasPrefix(k, model.EnvFlagPrefix) {
				environment[k] = *v
			}
		}
		ports := make(model.Exposes, 0)
		seenPorts := make([]string, 0)
		for _, port := range app.Ports {
			target := fmt.Sprintf("%d/%s", port.Target, port.Protocol)
			if !slices.Contains(seenPorts, target) {
				ports = append(ports, model.Expose{
					Port:      int32(port.Target),
					Protocol:  port.Protocol,
					Published: port.Published,
				})
				seenPorts = append(seenPorts, target)
			}
		}
		networks, ret := buildChallengeNetworks(app.Networks, networkDefinitions, mode == model.PodMode && rangeRole(rangeConfig, app) != model.RangeGatewayRole)
		if !ret.OK {
			return model.ChallengeTemplate{}, nil, nil, ret
		}
		containerTemplate := model.ChallengeContainerTemplate{
			Key:         containerKey,
			Name:        name,
			Image:       app.Image,
			CPU:         app.CPUS,
			Memory:      int64(app.MemLimit),
			WorkingDir:  app.WorkingDir,
			Command:     app.Command,
			Environment: environment,
			Exposes:     append(model.Exposes(nil), ports...),
		}
		if rangeRole(rangeConfig, app) == model.RangeGatewayRole {
			// 玩家网关是平台固定的跳板容器,镜像由平台决定。
			containerTemplate.Image = config.Env.K8S.Range.JumperImage
		}
		if boot, ok := app.Extensions[model.XBootExtension].(model.XBoot); ok {
			containerTemplate.Bootloader = boot.Bootloader
			containerTemplate.SecureBoot = boot.SecureBoot
		}
		if kubeVirt, ok := app.Extensions[model.XKubeVirtExtension].(bool); ok {
			containerTemplate.KubeVirt = kubeVirt
		}
		if cloudInit, ok := app.Extensions[model.XCloudInitExtension].(model.XCloudInit); ok {
			containerTemplate.UserData = cloudInit.CloudConfig()
			for _, writeFile := range cloudInit.WriteFiles {
				for _, value := range extractFlagTemplates(writeFile.Content) {
					flagOptions = append(flagOptions, model.ChallengeFlag{
						Value: value,
						Binding: model.FlagBinding{
							PodKey:       podKey,
							ContainerKey: containerKey,
							Type:         model.CloudInitFileFlagBindingType,
							Target:       writeFile.Path,
						},
					})
				}
			}
		}
		if volumes, ok := app.Extensions[model.XVolumesExtension].([]model.XVolume); ok {
			for _, volume := range volumes {
				if volume.Path == "" {
					continue
				}
				containerTemplate.VolumeMounts = append(containerTemplate.VolumeMounts, volume)
				for _, value := range extractFlagTemplates(volume.Content) {
					flagOptions = append(flagOptions, model.ChallengeFlag{
						Value: value,
						Binding: model.FlagBinding{
							PodKey:       podKey,
							ContainerKey: containerKey,
							Type:         model.FileFlagBindingType,
							Target:       volume.Path,
						},
					})
				}
			}
		}
		// 环境里已经存在的 flag,平台不注入,只按申明值判定答案。
		if declared, ok := app.Extensions[model.XFlagExtension].([]model.XFlag); ok {
			for _, item := range declared {
				if item.Name == "" || item.Value == "" {
					continue
				}
				flagOptions = append(flagOptions, model.ChallengeFlag{
					Value: model.DeclaredFlagValue(item.Value),
					Binding: model.FlagBinding{
						PodKey:       podKey,
						ContainerKey: containerKey,
						Type:         model.DeclaredFlagBindingType,
						Target:       item.Name,
					},
				})
			}
		}
		template.Pods = append(template.Pods, model.ChallengePodTemplate{
			Key:          podKey,
			Name:         name,
			Role:         rangeRole(rangeConfig, app),
			ServicePorts: append(model.Exposes(nil), ports...),
			Networks:     networks,
			Containers:   []model.ChallengeContainerTemplate{containerTemplate},
		})
		for k, v := range app.Environment {
			if strings.HasPrefix(k, model.EnvFlagPrefix) {
				flagOptions = append(flagOptions, model.ChallengeFlag{
					Value: *v,
					Binding: model.FlagBinding{
						PodKey:       podKey,
						ContainerKey: containerKey,
						Type:         model.EnvFlagBindingType,
						Target:       k,
					},
				})
			}
		}
	}
	return template, flagOptions, rangeConfig, model.SuccessRetVal()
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

func parseChallengeNetworks(networks types.Networks, prefix string) (map[string]model.NetworkDefinition, model.RetVal) {
	definitions := make(map[string]model.NetworkDefinition, len(networks))
	for _, network := range networks {
		name := strings.TrimPrefix(network.Name, prefix)
		if name == "default" {
			continue
		}
		if len(network.Ipam.Config) == 0 {
			return nil, invalidComposeYamlRetVal("Empty IPAM")
		}
		ipam := network.Ipam.Config[0]
		subnet, err := netip.ParsePrefix(ipam.Subnet)
		if err != nil {
			return nil, invalidComposeYamlRetVal(err.Error())
		}
		gateway, err := netip.ParseAddr(ipam.Gateway)
		if err != nil || !subnet.Contains(gateway) {
			return nil, invalidComposeYamlRetVal("Invalid gateway")
		}
		definitions[name] = model.NetworkDefinition{
			Name:    name,
			CIDR:    ipam.Subnet,
			Gateway: ipam.Gateway,
		}
	}
	return definitions, model.SuccessRetVal()
}

func buildChallengeNetworks(attachments map[string]*types.ServiceNetworkConfig, definitions map[string]model.NetworkDefinition, sharedPod bool) (model.Networks, model.RetVal) {
	networks := make(model.Networks, 0, len(attachments))
	for name, attachment := range attachments {
		if name == "default" {
			continue
		}
		if attachment == nil {
			return nil, invalidComposeYamlRetVal("Empty network name")
		}
		ip, err := netip.ParseAddr(attachment.Ipv4Address)
		if err != nil {
			return nil, invalidComposeYamlRetVal("Invalid ip")
		}
		definition, ok := definitions[name]
		if !ok {
			log.Logger.Warningf("Network %s not found in networks", name)
			return nil, invalidComposeYamlRetVal("Invalid network")
		}
		subnet, err := netip.ParsePrefix(definition.CIDR)
		if err != nil {
			return nil, invalidComposeYamlRetVal(err.Error())
		}
		if !subnet.Contains(ip) {
			return nil, invalidComposeYamlRetVal("Invalid subnet")
		}
		networks = append(networks, model.Network{
			Definition: definition,
			Attachment: model.NetworkAttachment{
				Name: name,
				IP:   attachment.Ipv4Address,
				MAC:  attachment.MacAddress,
			},
		})
	}
	if len(definitions) > 0 && len(networks) == 0 && !sharedPod {
		return nil, invalidComposeYamlRetVal("Invalid networks")
	}
	return networks, model.SuccessRetVal()
}

func extractFlagTemplates(content string) []string {
	seen := make(map[string]struct{})
	templates := make([]string, 0)
	for _, re := range []*regexp.Regexp{model.StaticFlagTmpl, model.DynamicFlagTmpl, model.UUIDFlagTmpl} {
		for _, value := range re.FindAllString(content, -1) {
			if _, ok := seen[value]; ok {
				continue
			}
			seen[value] = struct{}{}
			templates = append(templates, value)
		}
	}
	return templates
}

func CreateChallenge(tx *gorm.DB, form dto.CreateChallengeForm) (model.Challenge, model.RetVal) {
	var result model.Challenge
	ret := db.WithTransactionDB(tx, func(tx *gorm.DB) model.RetVal {
		challengeRepo, challengeFlagRepo := db.InitChallengeRepo(tx), db.InitChallengeFlagRepo(tx)
		hidden := form.ContestID != 0
		if form.Hidden != nil {
			hidden = *form.Hidden
		}
		var attempt int64
		if form.Attempt != nil {
			attempt = *form.Attempt
		}
		options := model.Challenge{
			RandID:          utils.UUID(),
			ContestID:       sql.Null[uint]{V: form.ContestID, Valid: form.ContestID > 0},
			Name:            form.Name,
			Description:     form.Description,
			Type:            form.Type,
			Category:        form.Category,
			GeneratorImage:  form.GeneratorImage,
			NetworkPolicies: form.NetworkPolicies,
			Hidden:          hidden,
			Attempt:         attempt,
			Hints:           form.Hints,
			Tags:            form.Tags,
		}
		var podFlagOptions []model.ChallengeFlag
		if form.Type == model.PodsChallengeType {
			template, flags, rangeConfig, ret := buildChallengeTemplate(form.DockerCompose)
			if !ret.OK {
				return ret
			}
			options.Template = template
			options.RangeConfig = rangeConfig
			podFlagOptions = flags
		}
		challenge, ret := challengeRepo.Create(options)
		if !ret.OK {
			return ret
		}
		switch form.Type {
		case model.StaticChallengeType, model.DynamicChallengeType:
			for _, flag := range form.Flags {
				if _, ret = challengeFlagRepo.Create(newChallengeFlag(challenge.ID, flag)); !ret.OK {
					return ret
				}
			}
		case model.PodsChallengeType:
			for _, flag := range podFlagOptions {
				flag.ChallengeID = challenge.ID
				if _, ret = challengeFlagRepo.Create(flag); !ret.OK {
					return ret
				}
			}
		default:
			return model.FailRetVal(i18n.Model.Challenge.InvalidType, "Challenge", fmt.Sprintf("challenge_id=%d,type=%s", challenge.ID, form.Type), nil)
		}
		warmChallengeImages(challenge)
		result, ret = challengeRepo.GetByID(challenge.ID, db.GetOptions{
			Preloads: map[string]db.GetOptions{"ChallengeFlags": {}},
		})
		return ret
	})
	return result, ret
}

// newChallengeFlag 返回带默认计分参数的 flag。
func newChallengeFlag(challengeID uint, value string) model.ChallengeFlag {
	return model.ChallengeFlag{
		ChallengeID:  challengeID,
		Value:        value,
		Generation:   1,
		Active:       true,
		Score:        1000,
		CurrentScore: 1000,
		Decay:        100,
		MinScore:     100,
		ScoreType:    model.StaticScoreType,
		Last:         time.Now(),
	}
}

func UpdateChallenge(tx *gorm.DB, challenge model.Challenge, form dto.UpdateChallengeForm) model.RetVal {
	challenge, ret := GetChallengeWithFlags(tx, challenge)
	if !ret.OK {
		return ret
	}
	contest := model.Contest{}
	if challenge.ContestID.Valid {
		contest, ret = db.InitContestRepo(tx).GetByID(challenge.ContestID.V)
		if !ret.OK {
			return ret
		}
	}
	return db.WithTransactionDB(tx, func(tx *gorm.DB) (result model.RetVal) {
		defer func() {
			if result.OK {
				if updated, ret := db.InitChallengeRepo(tx).GetByID(challenge.ID); ret.OK {
					warmChallengeImages(updated)
				}
			}
		}()
		switch challenge.Type {
		case model.StaticChallengeType, model.DynamicChallengeType:
			if ret := syncChallengeFlags(tx, contest, challenge, form.Flags); !ret.OK {
				return ret
			}
			return db.InitChallengeRepo(tx).Update(challenge.ID, db.UpdateChallengeOptions{
				Name:           form.Name,
				Description:    form.Description,
				Category:       form.Category,
				GeneratorImage: form.GeneratorImage,
				Hidden:         form.Hidden,
				Attempt:        form.Attempt,
				Hints:          form.Hints,
				Tags:           form.Tags,
			})
		case model.PodsChallengeType:
			if form.DockerCompose != nil {
				template, flags, rangeConfig, ret := buildChallengeTemplate(*form.DockerCompose)
				if !ret.OK {
					return ret
				}
				if ret = db.InitChallengeRepo(tx).Update(challenge.ID, db.UpdateChallengeOptions{
					Name:            form.Name,
					Description:     form.Description,
					Category:        form.Category,
					NetworkPolicies: form.NetworkPolicies,
					Template:        &template,
					RangeConfig:     &rangeConfig,
					Hidden:          form.Hidden,
					Attempt:         form.Attempt,
					Hints:           form.Hints,
					Tags:            form.Tags,
				}); !ret.OK {
					return ret
				}
				return ReconcileChallengeFlags(tx, challenge, flags)
			}
			return db.InitChallengeRepo(tx).Update(challenge.ID, db.UpdateChallengeOptions{
				Name:            form.Name,
				Description:     form.Description,
				Category:        form.Category,
				NetworkPolicies: form.NetworkPolicies,
				Hidden:          form.Hidden,
				Attempt:         form.Attempt,
				Hints:           form.Hints,
				Tags:            form.Tags,
			})
		default:
			return model.FailRetVal(i18n.Model.Challenge.InvalidType, "Challenge", fmt.Sprintf("challenge_id=%d,type=%s", challenge.ID, challenge.Type), nil)
		}
	})
}

// syncChallengeFlags 让题目的 flag 集合与提交结果保持一致。
// 值变化时保留 flag id 并推进代次，未解出队伍的答案按新模板重新渲染。
func syncChallengeFlags(tx *gorm.DB, contest model.Contest, challenge model.Challenge, flags []struct {
	ID    uint   `form:"id" json:"id"`
	Value string `form:"value" json:"value"`
}) model.RetVal {
	repo := db.InitChallengeFlagRepo(tx)
	existing := make(map[uint]model.ChallengeFlag, len(challenge.ChallengeFlags))
	for _, flag := range challenge.ChallengeFlags {
		existing[flag.ID] = flag
	}
	kept := make(map[uint]struct{}, len(flags))
	for _, flag := range flags {
		old, ok := existing[flag.ID]
		if !ok {
			if _, ret := repo.Create(newChallengeFlag(challenge.ID, flag.Value)); !ret.OK {
				return ret
			}
			continue
		}
		kept[flag.ID] = struct{}{}
		if old.Value == flag.Value {
			continue
		}
		generation := old.Generation + 1
		value := flag.Value
		if ret := repo.Update(old.ID, db.UpdateChallengeFlagOptions{
			Value:      &value,
			Generation: &generation,
		}); !ret.OK {
			return ret
		}
		if contest.ID == 0 {
			continue
		}
		if ret := RerenderTeamFlagValues(tx, contest, old, value); !ret.OK {
			return ret
		}
	}
	removed := make([]uint, 0)
	for id := range existing {
		if _, ok := kept[id]; !ok {
			removed = append(removed, id)
		}
	}
	return repo.Delete(removed...)
}
