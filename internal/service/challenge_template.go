package service

import (
	"fmt"
	"maps"
	"net/netip"
	"regexp"
	"slices"
	"strings"

	"github.com/compose-spec/compose-go/v2/types"

	"CBCTF/internal/i18n"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
	"CBCTF/internal/utils"
)

// challengeMode 读取 compose 顶层声明的题目形态。
func challengeMode(project *types.Project) (model.ChallengeMode, model.RetVal) {
	value, ok := project.Extensions[model.XModeExtension].(string)
	if !ok || strings.TrimSpace(value) == "" {
		return "", invalidComposeYamlRetVal("x-mode is required")
	}
	mode := model.ChallengeMode(strings.TrimSpace(value))
	switch mode {
	case model.PodMode, model.VPCMode:
		return mode, model.SuccessRetVal()
	}
	return "", invalidComposeYamlRetVal(fmt.Sprintf("x-mode %s should be pod or vpc", value))
}

// loadComposeProject 解析 compose 声明并按平台扩展加载它。
func loadComposeProject(dockerCompose, prefix string) (*types.Project, model.RetVal) {
	raw, err := utils.ParseComposeYaml(dockerCompose)
	if err != nil {
		log.Logger.Warningf("Failed to parse DockerCompose: %v", err)
		return nil, model.FailRetVal(i18n.Common.UnknownError, "ChallengeTemplate", "", err)
	}
	project, err := utils.LoadComposeProject(raw, prefix, map[string]any{
		model.XVolumesExtension:   []model.XVolume{},
		model.XKubeVirtExtension:  false,
		model.XBootExtension:      model.XBoot{},
		model.XCloudInitExtension: model.CloudInitConfig{},
		model.XPeersExtension:     []string{},
		model.XFlagExtension:      []model.XFlag{},
		model.XModeExtension:      "",
	})
	if err != nil {
		log.Logger.Warningf("Failed to load DockerCompose: %v", err)
		return nil, model.FailRetVal(i18n.Common.UnknownError, "ChallengeTemplate", "", err)
	}
	return project, model.SuccessRetVal()
}

// buildChallengeTemplate 从 compose 声明生成题目模板与其中的 flag。
func buildChallengeTemplate(dockerCompose string) (model.ChallengeTemplate, []model.ChallengeFlag, *model.RangeConfig, model.RetVal) {
	prefix := utils.RandHexStr(10)
	project, ret := loadComposeProject(dockerCompose, prefix)
	// 加载失败时 project 为 nil，解引用前显式判空。
	if !ret.OK || project == nil {
		return model.ChallengeTemplate{}, nil, nil, ret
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
	flags := make([]model.ChallengeFlag, 0)
	for _, name := range slices.Sorted(maps.Keys(project.Services)) {
		app := project.Services[name]
		pod, serviceFlags, ret := buildChallengePodTemplate(app, mode, networkDefinitions)
		if !ret.OK {
			return model.ChallengeTemplate{}, nil, nil, ret
		}
		template.Pods = append(template.Pods, pod)
		flags = append(flags, serviceFlags...)
	}
	return template, flags, rangeConfig, model.SuccessRetVal()
}

// buildChallengePodTemplate 把一个 compose service 变成题目模板里的一个 Pod。
func buildChallengePodTemplate(app types.ServiceConfig, mode model.ChallengeMode, networkDefinitions map[string]model.NetworkDefinition) (model.ChallengePodTemplate, []model.ChallengeFlag, model.RetVal) {
	name := app.Name
	if app.ContainerName != "" {
		name = app.ContainerName
	}
	if app.Image == "" {
		return model.ChallengePodTemplate{}, nil, model.FailRetVal(i18n.Model.Challenge.EmptyImage, "Challenge", "service="+name, nil)
	}
	containerKey := strings.ToLower(name)
	podKey := containerKey
	environment := make(map[string]string)
	for k, v := range app.Environment {
		// compose 的 `- KEY` 形式没有值，容器里不设置这个变量。
		if v == nil || strings.HasPrefix(k, model.EnvFlagPrefix) {
			continue
		}
		environment[k] = *v
	}
	ports := buildServicePorts(app)
	networks, ret := buildChallengeNetworks(app.Networks, networkDefinitions, mode == model.PodMode)
	if !ret.OK {
		return model.ChallengePodTemplate{}, nil, ret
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
	applyServiceExtensions(app, &containerTemplate)
	return model.ChallengePodTemplate{
		Key:          podKey,
		Name:         name,
		ServicePorts: append(model.Exposes(nil), ports...),
		Networks:     networks,
		Containers:   []model.ChallengeContainerTemplate{containerTemplate},
	}, collectServiceFlags(app, containerTemplate, podKey, containerKey), model.SuccessRetVal()
}

// buildServicePorts 汇总 service 发布的端口,同一个端口只留一次。
func buildServicePorts(app types.ServiceConfig) model.Exposes {
	ports := make(model.Exposes, 0)
	seen := make([]string, 0)
	for _, port := range app.Ports {
		target := fmt.Sprintf("%d/%s", port.Target, port.Protocol)
		if slices.Contains(seen, target) {
			continue
		}
		ports = append(ports, model.Expose{
			Port:      int32(port.Target),
			Protocol:  port.Protocol,
			Published: port.Published,
		})
		seen = append(seen, target)
	}
	return ports
}

// applyServiceExtensions 把 service 的扩展声明填进容器模板。
func applyServiceExtensions(app types.ServiceConfig, containerTemplate *model.ChallengeContainerTemplate) {
	if boot, ok := app.Extensions[model.XBootExtension].(model.XBoot); ok {
		containerTemplate.Bootloader = boot.Bootloader
		containerTemplate.SecureBoot = boot.SecureBoot
	}
	if cloudInit, ok := app.Extensions[model.XCloudInitExtension].(model.CloudInitConfig); ok {
		containerTemplate.UserData = cloudInit
	}
	if kubeVirt, ok := app.Extensions[model.XKubeVirtExtension].(bool); ok {
		containerTemplate.KubeVirt = kubeVirt
	}
	if volumes, ok := app.Extensions[model.XVolumesExtension].([]model.XVolume); ok {
		for _, volume := range volumes {
			if volume.Path == "" {
				continue
			}
			containerTemplate.VolumeMounts = append(containerTemplate.VolumeMounts, volume)
		}
	}
}

// collectServiceFlags 收集 service 里声明的 flag。
func collectServiceFlags(app types.ServiceConfig, containerTemplate model.ChallengeContainerTemplate, podKey, containerKey string) []model.ChallengeFlag {
	flags := make([]model.ChallengeFlag, 0)
	// cloud-init 只在虚拟机里执行,普通容器拿不到里面的文件,里面的 flag 不成立。
	if containerTemplate.KubeVirt {
		for _, writeFile := range containerTemplate.UserData.WriteFiles {
			for _, value := range extractFlagTemplates(writeFile.Content) {
				flags = append(flags, model.NewChallengeFlag(0, value, model.FlagBinding{
					PodKey:       podKey,
					ContainerKey: containerKey,
					Type:         model.CloudInitFileFlagBindingType,
					Target:       writeFile.Path,
				}))
			}
		}
	} else {
		// 虚拟机没有卷挂载,里面的 flag 不成立。
		for _, volume := range containerTemplate.VolumeMounts {
			for _, value := range extractFlagTemplates(volume.Content) {
				flags = append(flags, model.NewChallengeFlag(0, value, model.FlagBinding{
					PodKey:       podKey,
					ContainerKey: containerKey,
					Type:         model.FileFlagBindingType,
					Target:       volume.Path,
				}))
			}
		}
	}
	// 环境里已经存在的 flag,平台不注入,只按申明值判定答案。
	if declared, ok := app.Extensions[model.XFlagExtension].([]model.XFlag); ok {
		for _, item := range declared {
			if item.Name == "" || item.Value == "" {
				continue
			}
			flags = append(flags, model.NewChallengeFlag(0, model.DeclaredFlagValue(item.Value), model.FlagBinding{
				PodKey:       podKey,
				ContainerKey: containerKey,
				Type:         model.DeclaredFlagBindingType,
				Target:       item.Name,
			}))
		}
	}
	// 虚拟机没有环境变量,里面的 flag 不成立。
	if !containerTemplate.KubeVirt {
		for _, k := range slices.Sorted(maps.Keys(app.Environment)) {
			v := app.Environment[k]
			if v != nil && strings.HasPrefix(k, model.EnvFlagPrefix) {
				flags = append(flags, model.NewChallengeFlag(0, *v, model.FlagBinding{
					PodKey:       podKey,
					ContainerKey: containerKey,
					Type:         model.EnvFlagBindingType,
					Target:       k,
				}))
			}
		}
	}
	return flags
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
	for _, name := range slices.Sorted(maps.Keys(attachments)) {
		attachment := attachments[name]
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
