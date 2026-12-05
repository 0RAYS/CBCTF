package model

import (
	"database/sql"
	"database/sql/driver"
	"encoding/json"
	"fmt"
	"net/netip"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"time"

	"CBCTF/internal/config"
)

const (
	WaitingVictimStatus     = WaitingStatus
	PendingVictimStatus     = PendingStatus
	RunningVictimStatus     = RunningStatus
	TerminatingVictimStatus = TerminatingStatus
	StoppedVictimStatus     = StoppedStatus
)

// 靶机实例的种类。range 实例带靶场拓扑,网段之间按 x-peers 互通。
const (
	VictimKindTarget = "target"
	VictimKindRange  = "range"
)

// 靶机实例的运行形态。pod 实例共享一个 Pod 网络,vpc 实例独占 Kube-OVN 子网。
const (
	VictimModePod = "pod"
	VictimModeVPC = "vpc"
)

// Victim 靶机实例
type Victim struct {
	Start            time.Time       `gorm:"default:null" json:"start"`
	Status           string          `gorm:"index" json:"status"`
	Kind             string          `gorm:"index;default:'target'" json:"kind"`
	Resources        VictimResources `gorm:"serializer:json;type:jsonb;default:'{}'" json:"-"`
	Pods             []Pod           `gorm:"constraint:OnDelete:CASCADE;" json:"-"`
	Endpoints        Endpoints       `gorm:"default:null;type:jsonb" json:"-"`
	ExposedEndpoints Endpoints       `gorm:"default:null;type:jsonb" json:"-"`
	Spec             VictimSpec      `gorm:"serializer:json;type:jsonb;default:'{}'" json:"-"`
	Team             Team            `json:"-"`
	Contest          Contest         `json:"-"`
	User             User            `json:"-"`
	Challenge        Challenge       `json:"-"`
	ContestID        sql.Null[uint]  `gorm:"index" json:"contest_id"`
	TeamID           sql.Null[uint]  `gorm:"index" json:"team_id"`
	ChallengeID      uint            `gorm:"index" json:"challenge_id"`
	UserID           sql.Null[uint]  `gorm:"index" json:"user_id"`
	Duration         time.Duration   `json:"duration"`
	BaseModel
}

// IsRange 判断该实例是否为靶场实例。
func (v Victim) IsRange() bool {
	return v.Kind == VictimKindRange
}

// RunLogTarget 返回该实例的运行日志目标。
// 后台测试实例没有队伍，它的日志按题目归档，实例停止后日志依然找得到。
func (v Victim) RunLogTarget() string {
	if !v.TeamID.Valid {
		return TestVictimRunLogTarget(v.ChallengeID)
	}
	return VictimRunLogTarget(v.ID)
}

// Mode 返回实例的运行形态。实例独占 Kube-OVN 子网时是 vpc,其余共享一个 Pod 网络。
func (v Victim) Mode() string {
	if len(v.Spec.NetworkPlan.Subnets) > 0 {
		return VictimModeVPC
	}
	return VictimModePod
}

func (v Victim) TrafficBasePath() string {
	return filepath.Join(config.Env.DataDir, "traffics", "victim-"+strconv.FormatUint(uint64(v.ID), 10))
}

func (v Victim) TrafficZipPath() string {
	return filepath.Join(v.TrafficBasePath(), "traffics.zip")
}

// TrafficInternalIPs uses recorded instance addresses, not traffic frequency or
// public FRP endpoints (which belong to the platform, not the target network).
func (v Victim) TrafficInternalIPs() map[string]bool {
	ips := make(map[string]bool)
	add := func(value string) {
		if prefix, err := netip.ParsePrefix(value); err == nil {
			value = prefix.Addr().String()
		}
		if ip, err := netip.ParseAddr(value); err == nil {
			ips[ip.Unmap().String()] = true
		}
	}
	for _, pod := range v.Pods {
		for _, network := range pod.Spec.Networks {
			add(network.Attachment.IP)
		}
	}
	for _, pod := range v.Spec.Pods {
		for _, network := range pod.Networks {
			add(network.Attachment.IP)
		}
	}
	for _, endpoint := range v.Endpoints {
		add(endpoint.IP)
	}
	return ips
}

// TrafficProxyPorts Match the nginx listener ports allocated by k8s.AddFrpc exactly. Ephemeral
// reverse-flow ports must not be mistaken for trusted PROXY destinations.
func (v Victim) TrafficProxyPorts() map[uint16]bool {
	ports := make(map[uint16]bool)
	for index, endpoint := range v.Endpoints {
		if strings.EqualFold(endpoint.Protocol, "tcp") && 10000+index <= 65535 {
			ports[uint16(10000+index)] = true
		}
	}
	return ports
}

func (v Victim) RemoteAddr() []string {
	data := make([]string, 0)
	for _, endpoint := range v.ExposedEndpoints {
		addr := fmt.Sprintf("%s://%s:%d", strings.ToLower(endpoint.Protocol), endpoint.IP, endpoint.Port)
		if strings.TrimSpace(endpoint.Name) != "" {
			addr = fmt.Sprintf("%s: %s", endpoint.Name, addr)
		}
		data = append(data, addr)
	}
	return data
}

func (v Victim) Remaining() time.Duration {
	return v.Start.Add(v.Duration).Sub(time.Now())
}

type VPC struct {
	Name    string    `json:"name"`
	Subnets []*Subnet `json:"subnets"`
}

type Subnet struct {
	NetAttachDef *NetAttachDef `json:"net_attach_def"`
	DefName      string        `json:"def_name"`
	Name         string        `json:"name"`
	CIDRBlock    string        `json:"cidr_block"`
	Gateway      string        `json:"gateway"`
	ExcludeIps   []string      `json:"exclude_ips"`
}

type NetAttachDef struct {
	Name string `json:"name"`
}

func (v VPC) Value() (driver.Value, error) {
	subnets := make([]*Subnet, 0, len(v.Subnets))
	for _, subnet := range v.Subnets {
		if subnet == nil {
			continue
		}
		if valid, ok := validSubnet(*subnet); ok {
			subnets = append(subnets, &valid)
		}
	}
	v.Subnets = subnets
	return json.Marshal(v)
}

// validSubnet 返回裁剪后的子网拷贝，落库前的裁剪不动调用方持有的声明。
func validSubnet(subnet Subnet) (Subnet, bool) {
	cidr, err := netip.ParsePrefix(subnet.CIDRBlock)
	if err != nil {
		return Subnet{}, false
	}
	gateway, err := netip.ParseAddr(subnet.Gateway)
	if err != nil || !cidr.Contains(gateway) {
		return Subnet{}, false
	}
	subnet.ExcludeIps = slices.DeleteFunc(slices.Clone(subnet.ExcludeIps), func(ip string) bool {
		i, err := netip.ParseAddr(ip)
		return err != nil || !cidr.Contains(i)
	})
	return subnet, true
}

func (v *VPC) Scan(value any) error {
	if err := scanJSON(value, v); err != nil {
		return fmt.Errorf("failed to scan VPC value: %v", value)
	}
	return nil
}

type Endpoint struct {
	Name     string `json:"name"`
	IP       string `json:"ip"`
	Protocol string `json:"protocol"`
	Port     int32  `json:"port"`
}

type Endpoints []Endpoint

func (e Endpoints) Value() (driver.Value, error) {
	return json.Marshal(slices.DeleteFunc(slices.Clone(e), func(e Endpoint) bool {
		if strings.TrimSpace(e.IP) == "" {
			return true
		}
		if e.Port < 0 || e.Port > 65535 {
			return true
		}
		if strings.ToLower(e.Protocol) != "tcp" && strings.ToLower(e.Protocol) != "udp" {
			return true
		}
		return false
	}))
}

func (e *Endpoints) Scan(value any) error {
	if err := scanJSON(value, e); err != nil {
		return fmt.Errorf("failed to scan Endpoints value: %v", value)
	}
	return nil
}
