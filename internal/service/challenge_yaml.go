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
		if cfg.Extensions == nil {
			cfg.Extensions = types.Extensions{}
		}
		cfg.Extensions[model.XModeExtension] = string(template.Mode)
	}

	networks := make(map[string]model.NetworkDefinition)
	for _, pod := range template.Pods {
		for _, container := range pod.Containers {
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
			xVolumes := make([]model.XVolume, 0)
			declaredFlags := make([]model.XFlag, 0)
			for _, flag := range challengeFlags {
				if flag.Binding.PodKey != pod.Key || flag.Binding.ContainerKey != container.Key {
					continue
				}
				switch flag.Binding.Type {
				case model.EnvFlagBindingType:
					if service.Environment == nil {
						service.Environment = make(map[string]*string)
					}
					service.Environment[flag.Binding.Target] = new(flag.Value)
				case model.FileFlagBindingType:
					xVolumes = append(xVolumes, model.XVolume{
						Path:    flag.Binding.Target,
						Content: flag.Value,
					})
				case model.DeclaredFlagBindingType:
					declaredFlags = append(declaredFlags, model.XFlag{
						Name:  flag.Binding.Target,
						Value: flag.Value,
					})
				}
			}
			extensions := make(types.Extensions)
			if len(xVolumes) > 0 {
				extensions[model.XVolumesExtension] = xVolumes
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
				extensions[model.XCloudInitExtension] = model.XCloudInit{
					Users:             container.UserData.Users,
					Groups:            container.UserData.Groups,
					WriteFiles:        container.UserData.WriteFiles,
					SSHAuthorizedKeys: container.UserData.SSHAuthorizedKeys,
				}
			}
			if len(extensions) > 0 {
				service.Extensions = extensions
			}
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
