package service

import (
	"strings"
	"testing"

	"CBCTF/internal/log"
	"CBCTF/internal/model"
)

const podModeCompose = `x-mode: pod
services:
  web:
    image: nginx:latest
    ports: ["80"]
  cache:
    image: redis:latest
    ports: ["6379"]
`

const vpcModeCompose = `x-mode: vpc
services:
  web:
    image: nginx:latest
    ports: ["80"]
    networks:
      lan: {ipv4_address: 10.1.0.2}
networks:
  lan:
    ipam:
      config:
        - subnet: 10.1.0.0/24
          gateway: 10.1.0.1
`

const podModeRangeCompose = `x-mode: pod
x-range:
  gateway: jumper
  access_network: access
services:
  jumper:
    x-role: gateway
    networks:
      access: {ipv4_address: 192.168.99.254}
  web:
    image: nginx:latest
    networks:
      access: {ipv4_address: 192.168.99.253}
networks:
  access:
    ipam:
      config:
        - subnet: 192.168.99.0/24
          gateway: 192.168.99.1
`

func TestChallengeModeIsRequired(t *testing.T) {
	log.Init()
	cases := map[string]string{
		"missing": strings.Replace(podModeCompose, "x-mode: pod\n", "", 1),
		"invalid": strings.Replace(podModeCompose, "x-mode: pod", "x-mode: hypervisor", 1),
	}
	for name, compose := range cases {
		t.Run(name, func(t *testing.T) {
			if _, _, _, ret := buildChallengeTemplate(compose); ret.OK {
				t.Fatalf("compose accepted without a valid mode")
			}
		})
	}
}

func TestChallengeModeIsRecorded(t *testing.T) {
	template, _, _, ret := buildChallengeTemplate(vpcModeCompose)
	if !ret.OK {
		t.Fatalf("compose load: %+v", ret)
	}
	if template.Mode != model.VPCMode {
		t.Fatalf("mode: %+v", template.Mode)
	}
}

func TestChallengeModeRejectsIllegalShapes(t *testing.T) {
	log.Init()
	withPlatformJumperImage(t)
	cases := map[string]string{
		"pod mode with custom networks": strings.Replace(podModeCompose, "x-mode: pod", "x-mode: pod\nnetworks:\n  lan:\n    ipam:\n      config:\n        - subnet: 10.1.0.0/24\n          gateway: 10.1.0.1", 1),
		"pod mode with a selected network": podModeRangeCompose,
		"pod mode with a virtual machine": strings.Replace(podModeCompose, "    image: nginx:latest", "    image: nginx:latest\n    x-kubevirt: true", 1),
		"pod mode with a duplicated port": strings.Replace(podModeCompose, "ports: [\"6379\"]", "ports: [\"80\"]", 1),
		"vpc mode without networks":       strings.Replace(vpcModeCompose, "x-mode: vpc", "x-mode: vpc\nnetworks:\n", 1),
		"vpc mode without a selected network": strings.Replace(vpcModeCompose, "    networks:\n      lan: {ipv4_address: 10.1.0.2}\n", "", 1),
		"vm mode with a container":           strings.Replace(vpcModeCompose, "x-mode: vpc", "x-mode: vm", 1),
		"address outside the subnet":         strings.Replace(vpcModeCompose, "ipv4_address: 10.1.0.2", "ipv4_address: 10.2.0.2", 1),
		"address on the gateway":             strings.Replace(vpcModeCompose, "ipv4_address: 10.1.0.2", "ipv4_address: 10.1.0.1", 1),
		"address on the subnet address":      strings.Replace(vpcModeCompose, "ipv4_address: 10.1.0.2", "ipv4_address: 10.1.0.0", 1),
		"address on the broadcast address":   strings.Replace(vpcModeCompose, "ipv4_address: 10.1.0.2", "ipv4_address: 10.1.0.255", 1),
	}
	for name, compose := range cases {
		t.Run(name, func(t *testing.T) {
			if _, _, _, ret := buildChallengeTemplate(compose); ret.OK {
				t.Fatalf("compose accepted: %s", name)
			}
		})
	}
}

func TestChallengeModeRejectsOverlappingSubnets(t *testing.T) {
	compose := `x-mode: vpc
services:
  web:
    image: nginx:latest
    ports: ["80"]
    networks:
      lan: {ipv4_address: 10.1.0.2}
  dmz:
    image: nginx:latest
    networks:
      wide: {ipv4_address: 10.1.5.2}
networks:
  lan:
    ipam:
      config:
        - subnet: 10.1.0.0/24
          gateway: 10.1.0.1
  wide:
    ipam:
      config:
        - subnet: 10.1.0.0/16
          gateway: 10.1.0.1
`
	if _, _, _, ret := buildChallengeTemplate(compose); ret.OK {
		t.Fatal("compose with overlapping subnets accepted")
	}
}

func TestChallengeModeAcceptsVirtualMachines(t *testing.T) {
	compose := `x-mode: vm
services:
  guest:
    image: quay.io/kubevirt/fedora-cloud-container-disk-demo:latest
    mem_limit: 1g
    x-kubevirt: true
    networks:
      lan: {ipv4_address: 10.1.0.2, mac_address: "02:00:00:00:00:01"}
networks:
  lan:
    ipam:
      config:
        - subnet: 10.1.0.0/24
          gateway: 10.1.0.1
`
	template, _, _, ret := buildChallengeTemplate(compose)
	if !ret.OK {
		t.Fatalf("compose load: %+v", ret)
	}
	if template.Mode != model.VMMode || !template.Pods[0].Containers[0].KubeVirt {
		t.Fatalf("template: %+v", template)
	}
}
