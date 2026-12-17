package service

import (
	"github.com/compose-spec/compose-go/v2/types"

	"CBCTF/internal/log"
	"CBCTF/internal/model"
)

// peeredNetworks 返回网段申明互通的对端网段。
func peeredNetworks(rangeConfig *model.RangeConfig, network string) []string {
	if rangeConfig == nil {
		return nil
	}
	peers := make([]string, 0)
	for _, link := range rangeConfig.Peers {
		switch network {
		case link.From:
			peers = append(peers, link.To)
		case link.To:
			peers = append(peers, link.From)
		}
	}
	return peers
}

func Template2Yaml(template model.ChallengeTemplate, challengeFlags []model.ChallengeFlag, rangeConfig *model.RangeConfig) string {
	cfg := types.Project{
		Services: make(types.Services),
		Networks: make(types.Networks),
	}
	if template.Mode != "" {
		cfg.Extensions = types.Extensions{model.XModeExtension: string(template.Mode)}
	}

	networks := make(map[string]model.NetworkDefinition)
	for _, pod := range template.Pods {
		for _, container := range pod.Containers {
			service := composeService(pod, container, challengeFlags)
			if len(pod.Networks) > 0 {
				service.Networks = make(map[string]*types.ServiceNetworkConfig)
				for _, network := range pod.Networks {
					service.Networks[network.Attachment.Name] = &types.ServiceNetworkConfig{
						Ipv4Address: network.Attachment.IP,
						MacAddress:  network.Attachment.MAC,
					}
					networks[network.Definition.Name] = network.Definition
				}
			}
			cfg.Services[service.Name] = service
		}
	}
	for name, network := range networks {
		config := types.NetworkConfig{
			Ipam: types.IPAMConfig{
				Config: []*types.IPAMPool{
					{
						Subnet:  network.CIDR,
						Gateway: network.Gateway,
					},
				},
			},
		}
		if peers := peeredNetworks(rangeConfig, name); len(peers) > 0 {
			config.Extensions = types.Extensions{model.XPeersExtension: peers}
		}
		cfg.Networks[name] = config
	}
	res, err := cfg.MarshalYAML()
	if err != nil {
		log.Logger.Warningf("Failed to convert template to YAML: %s", err)
		return ""
	}
	return string(res)
}

// composeService 把容器模板还原成一个 compose service。
// 卷挂载与 cloud-init 内容取模板原文,flag 只补环境变量与申明项。
func composeService(pod model.ChallengePodTemplate, container model.ChallengeContainerTemplate, flags []model.ChallengeFlag) types.ServiceConfig {
	service := types.ServiceConfig{
		Name:       container.Name,
		Image:      container.Image,
		CPUS:       container.CPU,
		MemLimit:   types.UnitBytes(container.Memory),
		WorkingDir: container.WorkingDir,
		Command:    types.ShellCommand(container.Command),
	}
	if len(container.Exposes) > 0 {
		service.Ports = make([]types.ServicePortConfig, 0, len(container.Exposes))
		for _, expose := range container.Exposes {
			service.Ports = append(service.Ports, types.ServicePortConfig{
				Protocol:  expose.Protocol,
				Published: expose.Published,
				Mode:      "ingress",
				Target:    uint32(expose.Port),
			})
		}
	}
	if len(container.Environment) > 0 {
		service.Environment = make(map[string]*string)
		for key, value := range container.Environment {
			service.Environment[key] = new(value)
		}
	}
	declaredFlags := make([]model.XFlag, 0)
	for _, flag := range flags {
		if flag.Binding.PodKey != pod.Key || flag.Binding.ContainerKey != container.Key {
			continue
		}
		switch flag.Binding.Type.Site() {
		case model.FlagSiteEnvironment:
			if service.Environment == nil {
				service.Environment = make(map[string]*string)
			}
			service.Environment[flag.Binding.Target] = new(flag.Value)
		case model.FlagSiteDeclared:
			declaredFlags = append(declaredFlags, model.XFlag{
				Name:  flag.Binding.Target,
				Value: flag.Value,
			})
		case model.FlagSiteVolumeFile, model.FlagSiteCloudInitFile:
			// 卷与 cloud-init 的原文里保留着 flag 占位,flag 行不参与还原。
		default:
			log.Logger.Warningf("Flag %s has unknown binding type %q, left out of the compose YAML", flag.Binding.Target, flag.Binding.Type)
		}
	}
	extensions := make(types.Extensions)
	if len(container.VolumeMounts) > 0 {
		extensions[model.XVolumesExtension] = container.VolumeMounts
	}
	if len(declaredFlags) > 0 {
		extensions[model.XFlagExtension] = declaredFlags
	}
	if container.KubeVirt {
		extensions[model.XKubeVirtExtension] = true
	}
	if container.Bootloader != "" {
		extensions[model.XBootExtension] = model.XBoot{
			Bootloader: container.Bootloader,
			SecureBoot: container.SecureBoot,
		}
	}
	if !container.UserData.Empty() {
		extensions[model.XCloudInitExtension] = container.UserData
	}
	if len(extensions) > 0 {
		service.Extensions = extensions
	}
	return service
}
