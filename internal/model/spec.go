package model

import (
	"maps"
	"strings"
	"time"

	"go.yaml.in/yaml/v4"
)

type FlagBindingType string

const EnvFlagPrefix = "FLAG"

const (
	XVolumesExtension    = "x-volumes"
	XKubeVirtExtension   = "x-kubevirt"
	XBootExtension       = "x-boot"
	XCloudInitExtension  = "x-cloudinit"
	XRangeExtension      = "x-range"
	XRoleExtension       = "x-role"
	XFixedFlagsExtension = "x-fixed-flags"
	XModeExtension       = "x-mode"
)

// ChallengeMode 容器题目的运行形态，由 compose 顶层的 x-mode 显式声明。
type ChallengeMode string

const (
	// PodMode 所有容器合并进同一个 Pod，共用一套网络。
	PodMode ChallengeMode = "pod"
	// VPCMode 每个容器独占一个 Pod，挂在自定义网段上。
	VPCMode ChallengeMode = "vpc"
	// VMMode 每个节点是一台虚拟机。
	VMMode ChallengeMode = "vm"
)

// UsesVpc 形态是否需要自定义网段。
func (m ChallengeMode) UsesVpc() bool { return m == VPCMode || m == VMMode }

// UsesVm 形态的节点是否是虚拟机。
func (m ChallengeMode) UsesVm() bool { return m == VMMode }

type XVolume struct {
	Path    string `yaml:"path"`
	Content string `yaml:"content"`
}

// XFixedFlag 申明环境里自带的一个固定 flag。
// 平台不注入它,答案就是申明值,用于不支持注入 flag 的虚拟机等靶机。
type XFixedFlag struct {
	Name  string `yaml:"name" json:"name"`
	Value string `yaml:"value" json:"value"`
}

type XBoot struct {
	Bootloader string `json:"bootloader" yaml:"bootloader"`
	SecureBoot bool   `json:"secure_boot,omitempty" yaml:"secure_boot,omitempty"`
}

type XCloudInit struct {
	Users             []CloudInitUser      `yaml:"users,omitempty" json:"users"`
	Groups            []CloudInitGroup     `yaml:"groups,omitempty" json:"groups"`
	WriteFiles        []CloudInitWriteFile `yaml:"write_files,omitempty" json:"write_files"`
	SSHAuthorizedKeys []string             `yaml:"ssh_authorized_keys,omitempty" json:"ssh_authorized_keys"`
}

// XRange compose 顶层的靶场声明。
type XRange struct {
	PoolSize      int           `yaml:"pool_size,omitempty" json:"pool_size,omitempty"`
	MaxLeased     int           `yaml:"max_leased,omitempty" json:"max_leased,omitempty"`
	LeaseDuration int           `yaml:"lease_duration,omitempty" json:"lease_duration,omitempty"`
	Gateway       string        `yaml:"gateway,omitempty" json:"gateway,omitempty"`
	AccessNetwork string        `yaml:"access_network,omitempty" json:"access_network,omitempty"`
	SSHUser       string        `yaml:"ssh_user,omitempty" json:"ssh_user,omitempty"`
	Routes        []XRangeRoute `yaml:"routes,omitempty" json:"routes,omitempty"`
}

type XRangeRoute struct {
	From string `yaml:"from" json:"from"`
	To   string `yaml:"to" json:"to"`
}

// RangeConfig 转换 compose 声明的靶场配置。
func (x XRange) RangeConfig() RangeConfig {
	config := RangeConfig{
		PoolSize:      x.PoolSize,
		MaxLeased:     x.MaxLeased,
		LeaseDuration: time.Duration(x.LeaseDuration) * time.Second,
		GatewayKey:    x.Gateway,
		AccessNetwork: x.AccessNetwork,
		SSHUser:       x.SSHUser,
		Routes:        make([]RouteLink, 0, len(x.Routes)),
	}
	for _, route := range x.Routes {
		config.Routes = append(config.Routes, RouteLink{From: route.From, To: route.To})
	}
	return config
}

type CloudInitConfig struct {
	Users             []CloudInitUser      `yaml:"users,omitempty" json:"users"`
	Groups            []CloudInitGroup     `yaml:"groups,omitempty" json:"groups"`
	WriteFiles        []CloudInitWriteFile `yaml:"write_files,omitempty" json:"write_files"`
	SSHAuthorizedKeys []string             `yaml:"ssh_authorized_keys,omitempty" json:"ssh_authorized_keys"`
}

type CloudInitUser struct {
	Name              string   `yaml:"name" json:"name"`
	Gecos             string   `yaml:"gecos" json:"gecos"`
	Groups            []string `yaml:"groups,omitempty" json:"groups"`
	Sudo              []string `yaml:"sudo,omitempty" json:"sudo"`
	Shell             string   `yaml:"shell" json:"shell"`
	HomeDir           string   `yaml:"homedir" json:"homedir"`
	LockPasswd        bool     `yaml:"lock_passwd" json:"lock_passwd"`
	Passwd            string   `yaml:"passwd" json:"passwd"`
	PlainTextPasswd   string   `yaml:"plain_text_passwd" json:"plain_text_passwd"`
	SSHAuthorizedKeys []string `yaml:"ssh_authorized_keys,omitempty" json:"ssh_authorized_keys"`
	NoCreateHome      bool     `yaml:"no_create_home" json:"no_create_home"`
	System            bool     `yaml:"system" json:"system"`
}

type CloudInitGroup struct {
	Name    string   `yaml:"name" json:"name"`
	Members []string `yaml:"members,omitempty" json:"members"`
}

func (x XCloudInit) CloudConfig() CloudInitConfig {
	return CloudInitConfig{
		Users:             x.Users,
		Groups:            x.Groups,
		WriteFiles:        x.WriteFiles,
		SSHAuthorizedKeys: x.SSHAuthorizedKeys,
	}
}

type CloudInitWriteFile struct {
	Path        string `yaml:"path" json:"path"`
	Content     string `yaml:"content" json:"content"`
	Owner       string `yaml:"owner" json:"owner"`
	Permissions string `yaml:"permissions" json:"permissions"`
	Encoding    string `yaml:"encoding" json:"encoding"`
	Append      bool   `yaml:"append" json:"append"`
	Defer       bool   `yaml:"defer" json:"defer"`
}

func (c CloudInitConfig) Empty() bool {
	return len(c.Users) == 0 && len(c.Groups) == 0 && len(c.WriteFiles) == 0 && len(c.SSHAuthorizedKeys) == 0
}

// cloudConfig 是写进 guest 的 cloud-config 结构。
type cloudConfig struct {
	Users             []CloudInitUser      `yaml:"users,omitempty"`
	Groups            []CloudInitGroup     `yaml:"groups,omitempty"`
	WriteFiles        []cloudInitWriteFile `yaml:"write_files,omitempty"`
	SSHAuthorizedKeys []string             `yaml:"ssh_authorized_keys,omitempty"`
	RunCmd            [][]string           `yaml:"runcmd,omitempty"`
}

type cloudInitWriteFile struct {
	Path        string `yaml:"path"`
	Content     string `yaml:"content"`
	Permissions string `yaml:"permissions,omitempty"`
	Encoding    string `yaml:"encoding,omitempty"`
	Append      bool   `yaml:"append,omitempty"`
	Defer       bool   `yaml:"defer,omitempty"`
}

// String 渲染 guest 的 cloud-config。
// 文件属主不进 write_files,而是交给 runcmd 里的 chown:
// write-files 在部分镜像里先于 users-groups 执行,那时目标用户还不存在,
// cloud-init 会因为改不了属主而让整个模块报错,后面的用户也就没建起来。
func (c CloudInitConfig) String() (string, error) {
	if c.Empty() {
		return "", nil
	}
	config := cloudConfig{
		Groups:            c.Groups,
		SSHAuthorizedKeys: c.SSHAuthorizedKeys,
	}
	for _, user := range c.Users {
		if user.HomeDir == "" {
			user.HomeDir = "/home/" + user.Name
		}
		config.Users = append(config.Users, user)
		// 用户主目录可能被 write_files 提前建出来,那时它属于 root,
		// 用户自己反而写不进去,这里把属主补回来。
		if !user.System && !user.NoCreateHome && user.HomeDir != "/" {
			config.RunCmd = append(config.RunCmd, []string{"chown", user.Name + ":" + user.Name, user.HomeDir})
		}
	}
	for _, file := range c.WriteFiles {
		config.WriteFiles = append(config.WriteFiles, cloudInitWriteFile{
			Path:        file.Path,
			Content:     file.Content,
			Permissions: file.Permissions,
			Encoding:    file.Encoding,
			Append:      file.Append,
			Defer:       file.Defer,
		})
		if file.Owner != "" {
			config.RunCmd = append(config.RunCmd, []string{"chown", file.Owner, file.Path})
		}
	}
	data, err := yaml.Marshal(config)
	if err != nil {
		return "", err
	}
	return "#cloud-config\n" + strings.TrimSpace(string(data)), nil
}

const (
	EnvFlagBindingType           FlagBindingType = "env"
	FileFlagBindingType          FlagBindingType = "file"
	CloudInitFileFlagBindingType FlagBindingType = "cloudinit_file"
	FixedFlagBindingType         FlagBindingType = "fixed"
)

type FlagBinding struct {
	PodKey       string          `json:"pod_key"`
	ContainerKey string          `json:"container_key"`
	Type         FlagBindingType `json:"type"`
	Target       string          `json:"target"`
}

type ChallengeContainerTemplate struct {
	Key          string            `json:"key"`
	Name         string            `json:"name"`
	Image        string            `json:"image"`
	CPU          float32           `json:"cpu"`
	Memory       int64             `json:"memory"`
	WorkingDir   string            `json:"working_dir"`
	Command      []string          `json:"command"`
	Environment  map[string]string `json:"environment"`
	KubeVirt     bool              `json:"kubevirt"`
	Bootloader   string            `json:"bootloader"`
	SecureBoot   bool              `json:"secure_boot"`
	UserData     CloudInitConfig   `json:"user_data"`
	VolumeMounts []XVolume         `json:"volume_mounts"`
	Exposes      Exposes           `json:"exposes"`
}

type ChallengePodTemplate struct {
	Key          string                       `json:"key"`
	Name         string                       `json:"name"`
	Role         string                       `json:"role"`
	ServicePorts Exposes                      `json:"service_ports"`
	Networks     Networks                     `json:"networks"`
	Containers   []ChallengeContainerTemplate `json:"containers"`
}

type ChallengeTemplate struct {
	Mode ChallengeMode           `json:"mode"`
	Pods []ChallengePodTemplate `json:"pods"`
}

type VictimContainerSpec struct {
	Key          string            `json:"key"`
	Name         string            `json:"name"`
	Image        string            `json:"image"`
	Resources    ResourceSpec      `json:"resources"`
	WorkingDir   string            `json:"working_dir"`
	Command      []string          `json:"command"`
	Environment  map[string]string `json:"environment"`
	KubeVirt     bool              `json:"kubevirt"`
	Bootloader   string            `json:"bootloader"`
	SecureBoot   bool              `json:"secure_boot"`
	UserData     CloudInitConfig   `json:"user_data"`
	VolumeMounts []XVolume         `json:"volume_mounts"`
	Exposes      Exposes           `json:"exposes"`
}

type ResourceSpec struct {
	CPUMillis   int64 `json:"cpu_millis"`
	MemoryBytes int64 `json:"memory_bytes"`
}

type PodSpec struct {
	Key          string                `json:"key"`
	ServicePorts Exposes               `json:"service_ports"`
	Networks     Networks              `json:"networks"`
	Containers   []VictimContainerSpec `json:"containers"`
}

type VictimSpec struct {
	Pods            []PodSpec       `json:"pods"`
	NetworkPlan     VPC             `json:"network_plan"`
	NetworkPolicies NetworkPolicies `json:"network_policies"`
	FrpEnabled      bool            `json:"frp_enabled"`
	Routes          []RouteLink     `json:"routes"`
	// SharedPod 表示所有容器合并在同一个 Pod 里,策略按整块 Pod 汇总。
	SharedPod bool `json:"shared_pod"`
}

type VictimResources struct {
	Submitted     bool               `json:"submitted"`
	ReadyDeadline time.Time          `json:"ready_deadline"`
	UIDs          map[string]string  `json:"uids"`
	NodePorts     []NodePortEndpoint `json:"node_ports"`
	NetworkPlan   VPC                `json:"network_plan"`
	PodNames      []string           `json:"pod_names"`
	FrpcPodNames  []string           `json:"frpc_pod_names"`
}

type NodePortEndpoint struct {
	PodName  string   `json:"pod_name"`
	Endpoint Endpoint `json:"endpoint"`
}

// DeepCopy 返回 ChallengeTemplate 的深拷贝。
// 模板内含多层 slice / map，浅拷贝会让题库与比赛共享底层数组，改动一侧会污染另一侧。
func (t ChallengeTemplate) DeepCopy() ChallengeTemplate {
	if t.Pods == nil {
		return ChallengeTemplate{Mode: t.Mode}
	}
	pods := make([]ChallengePodTemplate, 0, len(t.Pods))
	for _, pod := range t.Pods {
		pods = append(pods, ChallengePodTemplate{
			Key:          pod.Key,
			Name:         pod.Name,
			Role:         pod.Role,
			ServicePorts: pod.ServicePorts.DeepCopy(),
			Networks:     pod.Networks.DeepCopy(),
			Containers:   copyChallengeContainers(pod.Containers),
		})
	}
	return ChallengeTemplate{Mode: t.Mode, Pods: pods}
}

func copyChallengeContainers(containers []ChallengeContainerTemplate) []ChallengeContainerTemplate {
	if containers == nil {
		return nil
	}
	result := make([]ChallengeContainerTemplate, 0, len(containers))
	for _, container := range containers {
		result = append(result, ChallengeContainerTemplate{
			Key:          container.Key,
			Name:         container.Name,
			Image:        container.Image,
			CPU:          container.CPU,
			Memory:       container.Memory,
			WorkingDir:   container.WorkingDir,
			Command:      append([]string(nil), container.Command...),
			Environment:  copyStringMap(container.Environment),
			KubeVirt:     container.KubeVirt,
			Bootloader:   container.Bootloader,
			SecureBoot:   container.SecureBoot,
			UserData:     container.UserData.DeepCopy(),
			VolumeMounts: append([]XVolume(nil), container.VolumeMounts...),
			Exposes:      container.Exposes.DeepCopy(),
		})
	}
	return result
}

func (c CloudInitConfig) DeepCopy() CloudInitConfig {
	if c.Users == nil && c.Groups == nil && c.WriteFiles == nil {
		return CloudInitConfig{}
	}
	result := CloudInitConfig{WriteFiles: append([]CloudInitWriteFile(nil), c.WriteFiles...)}
	for _, user := range c.Users {
		user.SSHAuthorizedKeys = append([]string(nil), user.SSHAuthorizedKeys...)
		result.Users = append(result.Users, user)
	}
	for _, group := range c.Groups {
		group.Members = append([]string(nil), group.Members...)
		result.Groups = append(result.Groups, group)
	}
	return result
}

func copyStringMap(source map[string]string) map[string]string {
	if source == nil {
		return nil
	}
	result := make(map[string]string, len(source))
	maps.Copy(result, source)
	return result
}
