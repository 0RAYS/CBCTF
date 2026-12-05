package service

import (
	"testing"

	"CBCTF/internal/model"
)

const vmFlagCompose = `x-mode: vpc
services:
  guest:
    image: quay.io/kubevirt/fedora-cloud-container-disk-demo:latest
    mem_limit: 1g
    x-isvm: true
    environment:
      - FLAG_ENV=uuid{}
    x-volumes:
      - path: /flag
        content: uuid{}
    x-cloudinit:
      write_files:
        - path: /etc/motd
          content: uuid{}
    networks:
      lan: {ipv4_address: 10.1.0.2, mac_address: "02:00:00:00:00:01"}
networks:
  lan:
    ipam:
      config:
        - subnet: 10.1.0.0/24
          gateway: 10.1.0.1
`

const containerFlagCompose = `x-mode: pod
services:
  web:
    image: nginx:latest
    ports: ["80"]
    environment:
      - FLAG_ENV=uuid{}
    x-volumes:
      - path: /flag
        content: uuid{}
    x-cloudinit:
      write_files:
        - path: /etc/motd
          content: uuid{}
`

const valuelessEnvCompose = `x-mode: pod
services:
  web:
    image: nginx:latest
    ports: ["80"]
    environment:
      - PLAIN
      - FLAG_ENV
`

func TestValuelessEnvironmentEntriesAreSkipped(t *testing.T) {
	template, flags, _, ret := buildChallengeTemplate(valuelessEnvCompose)
	if !ret.OK {
		t.Fatalf("compose load: %+v", ret)
	}
	if len(flags) != 0 {
		t.Fatalf("a valueless environment entry is not a flag: %+v", flags)
	}
	if environment := template.Pods[0].Containers[0].Environment; len(environment) != 0 {
		t.Fatalf("a valueless environment entry is not set: %+v", environment)
	}
}

func bindingTypes(flags []model.ChallengeFlag) map[model.FlagBindingType]int {
	types := make(map[model.FlagBindingType]int)
	for _, flag := range flags {
		types[flag.Binding.Type]++
	}
	return types
}

func TestVirtualMachineOnlyRegistersCloudInitFlags(t *testing.T) {
	_, flags, _, ret := buildChallengeTemplate(vmFlagCompose)
	if !ret.OK {
		t.Fatalf("compose load: %+v", ret)
	}
	types := bindingTypes(flags)
	if types[model.CloudInitFileFlagBindingType] != 1 {
		t.Fatalf("cloudinit flags: %+v", types)
	}
	if types[model.EnvFlagBindingType] != 0 || types[model.FileFlagBindingType] != 0 {
		t.Fatalf("undeliverable flags registered: %+v", types)
	}
}

func TestContainerOnlyRegistersEnvironmentAndFileFlags(t *testing.T) {
	_, flags, _, ret := buildChallengeTemplate(containerFlagCompose)
	if !ret.OK {
		t.Fatalf("compose load: %+v", ret)
	}
	types := bindingTypes(flags)
	if types[model.EnvFlagBindingType] != 1 || types[model.FileFlagBindingType] != 1 {
		t.Fatalf("flags: %+v", types)
	}
	if types[model.CloudInitFileFlagBindingType] != 0 {
		t.Fatalf("cloudinit flag registered for a container: %+v", types)
	}
}

func TestDerivedFlagsCarryCanonicalScoringDefaults(t *testing.T) {
	_, flags, _, ret := buildChallengeTemplate(containerFlagCompose)
	if !ret.OK {
		t.Fatalf("compose load: %+v", ret)
	}
	for _, flag := range flags {
		if flag.Decay != model.DefaultFlagDecay || flag.Score != model.DefaultFlagScore || flag.MinScore != model.DefaultFlagMinScore {
			t.Fatalf("derived flag scoring defaults: %+v", flag)
		}
	}
}
