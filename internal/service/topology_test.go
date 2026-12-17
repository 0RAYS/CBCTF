package service

import (
	"strings"
	"testing"
)

const rangeCompose = `x-mode: vpc
services:
  bastion:
    image: alpine:latest
    ports: ["22"]
    networks:
      mgmt: {ipv4_address: 192.168.99.254}
  router:
    image: alpine:latest
    networks:
      internal: {ipv4_address: 10.10.0.2}
      dmz: {ipv4_address: 10.20.0.2}
  web:
    image: nginx:latest
    networks:
      internal: {ipv4_address: 10.10.0.3}
networks:
  mgmt:
    ipam:
      config:
        - subnet: 192.168.99.0/24
          gateway: 192.168.99.1
    x-peers: [internal]
  internal:
    ipam:
      config:
        - subnet: 10.10.0.0/24
          gateway: 10.10.0.1
    x-peers: [dmz]
  dmz:
    ipam:
      config:
        - subnet: 10.20.0.0/24
          gateway: 10.20.0.1
`

func TestRangeTopologyParsesExtension(t *testing.T) {
	template, _, rangeConfig, ret := buildChallengeTemplate(rangeCompose)
	if !ret.OK {
		t.Fatalf("compose load: %+v", ret)
	}
	if rangeConfig == nil {
		t.Fatal("range config missing")
	}
	if len(rangeConfig.Peers) != 2 || rangeConfig.Peers[0].From != "dmz" || rangeConfig.Peers[0].To != "internal" {
		t.Fatalf("routes: %+v", rangeConfig.Peers)
	}
	if len(template.Pods) != 3 {
		t.Fatalf("pods: %+v", template.Pods)
	}
	for _, pod := range template.Pods {
		if pod.Containers[0].Image == "" {
			t.Fatalf("service %s lost its image", pod.Name)
		}
	}
}

func TestRangeTopologyRejectsInvalidDeclarations(t *testing.T) {
	cases := map[string]string{
		"unknown peer": strings.Replace(rangeCompose, "x-peers: [internal]", "x-peers: [missing]", 1),
		"self peer":    strings.Replace(rangeCompose, "x-peers: [dmz]", "x-peers: [internal]", 1),
	}
	for name, compose := range cases {
		t.Run(name, func(t *testing.T) {
			if _, _, _, ret := buildChallengeTemplate(compose); ret.OK {
				t.Fatalf("compose accepted: %s", name)
			}
		})
	}
}

func TestRangeTopologySurvivesYamlRoundTrip(t *testing.T) {
	template, flags, rangeConfig, ret := buildChallengeTemplate(rangeCompose)
	if !ret.OK {
		t.Fatalf("compose load: %+v", ret)
	}
	yaml := Template2Yaml(template, flags, rangeConfig)
	if !strings.Contains(yaml, "x-peers:") {
		t.Fatalf("network peers lost: %s", yaml)
	}
	if strings.Contains(yaml, "x-role") || strings.Contains(yaml, "x-range") {
		t.Fatalf("removed extension survived: %s", yaml)
	}
	_, _, parsed, ret := buildChallengeTemplate(yaml)
	if !ret.OK {
		t.Fatalf("round trip load: %+v", ret)
	}
	if parsed == nil || len(parsed.Peers) != 2 || parsed.Peers[1].From != "internal" || parsed.Peers[1].To != "mgmt" {
		t.Fatalf("round trip config: %+v", parsed)
	}
}
