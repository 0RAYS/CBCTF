package service

import "testing"

func TestChallengeTemplateOrdersServicesAndFlagsByName(t *testing.T) {
	compose := `x-mode: pod
services:
  web:
    image: nginx:latest
    ports: ["80"]
    environment:
      FLAG_Z: static{z}
      FLAG_A: static{a}
  api:
    image: alpine:latest
    ports: ["8080"]
`
	template, flags, _, ret := buildChallengeTemplate(compose)
	if !ret.OK {
		t.Fatalf("compose load: %+v", ret)
	}
	if len(template.Pods) != 2 || template.Pods[0].Name != "api" || template.Pods[1].Name != "web" {
		t.Fatalf("pod order: %+v", template.Pods)
	}
	if len(flags) != 2 || flags[0].Value != "static{a}" || flags[1].Value != "static{z}" {
		t.Fatalf("flag order: %+v", flags)
	}
}

func TestChallengeTemplateOrdersNetworksByName(t *testing.T) {
	compose := `x-mode: vpc
services:
  web:
    image: nginx:latest
    ports: ["80"]
    networks:
      zeta: {ipv4_address: 10.2.0.2}
      alpha: {ipv4_address: 10.1.0.2}
networks:
  zeta:
    ipam:
      config:
        - subnet: 10.2.0.0/24
          gateway: 10.2.0.1
  alpha:
    ipam:
      config:
        - subnet: 10.1.0.0/24
          gateway: 10.1.0.1
`
	template, _, _, ret := buildChallengeTemplate(compose)
	if !ret.OK {
		t.Fatalf("compose load: %+v", ret)
	}
	networks := template.Pods[0].Networks
	if len(networks) != 2 || networks[0].Attachment.Name != "alpha" || networks[1].Attachment.Name != "zeta" {
		t.Fatalf("network order: %+v", networks)
	}
	if networks[0].Definition.Name != "alpha" || networks[0].Definition.CIDR != "10.1.0.0/24" {
		t.Fatalf("network attachment mismatch: %+v", networks[0])
	}
}
