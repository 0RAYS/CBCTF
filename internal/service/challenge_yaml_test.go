package service

import (
	"fmt"
	"slices"
	"strings"
	"testing"

	"CBCTF/internal/model"
)

const volumeCompose = `x-mode: pod
services:
  web:
    image: nginx:latest
    ports: ["80"]
    x-volumes:
      - path: /flag
        content: |
          the secret is uuid{} inside
      - path: /etc/notes
        content: |
          nothing to hide
`

const vmVolumeCompose = `x-mode: vpc
services:
  guest:
    image: quay.io/kubevirt/fedora-cloud-container-disk-demo:latest
    mem_limit: 1g
    x-isvm: true
    x-volumes:
      - path: /flag
        content: uuid{}
    x-cloudinit:
      ssh_authorized_keys:
        - ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAITestKey
      users:
        - name: ctf
          groups: [wheel]
          sudo: ["ALL=(ALL) NOPASSWD:ALL"]
      write_files:
        - path: /root/flag.txt
          content: |
            flag is uuid{}
    networks:
      lan: {ipv4_address: 10.1.0.2, mac_address: "02:00:00:00:00:01"}
networks:
  lan:
    ipam:
      config:
        - subnet: 10.1.0.0/24
          gateway: 10.1.0.1
`

func volumeContent(template model.ChallengeTemplate, path string) (string, bool) {
	for _, pod := range template.Pods {
		for _, container := range pod.Containers {
			for _, volume := range container.VolumeMounts {
				if volume.Path == path {
					return volume.Content, true
				}
			}
		}
	}
	return "", false
}

func TestTemplate2YamlKeepsVolumesWithoutFlags(t *testing.T) {
	template, flags, rangeConfig, ret := buildChallengeTemplate(volumeCompose)
	if !ret.OK {
		t.Fatalf("compose load: %+v", ret)
	}
	yaml := Template2Yaml(template, flags, rangeConfig)

	roundTrip, _, _, ret := buildChallengeTemplate(yaml)
	if !ret.OK {
		t.Fatalf("round trip load: %+v", ret)
	}
	content, ok := volumeContent(roundTrip, "/etc/notes")
	if !ok {
		t.Fatalf("volume without flag lost: %s", yaml)
	}
	if !strings.Contains(content, "nothing to hide") {
		t.Fatalf("volume content: %q", content)
	}
}

func TestTemplate2YamlKeepsContentAroundFlags(t *testing.T) {
	template, flags, rangeConfig, ret := buildChallengeTemplate(volumeCompose)
	if !ret.OK {
		t.Fatalf("compose load: %+v", ret)
	}
	yaml := Template2Yaml(template, flags, rangeConfig)

	roundTrip, _, _, ret := buildChallengeTemplate(yaml)
	if !ret.OK {
		t.Fatalf("round trip load: %+v", ret)
	}
	content, ok := volumeContent(roundTrip, "/flag")
	if !ok {
		t.Fatalf("flag volume lost: %s", yaml)
	}
	if !strings.Contains(content, "the secret is uuid{} inside") {
		t.Fatalf("volume content around the flag: %q", content)
	}
}

func TestTemplate2YamlKeepsVirtualMachineVolumes(t *testing.T) {
	template, flags, rangeConfig, ret := buildChallengeTemplate(vmVolumeCompose)
	if !ret.OK {
		t.Fatalf("compose load: %+v", ret)
	}
	yaml := Template2Yaml(template, flags, rangeConfig)

	roundTrip, _, _, ret := buildChallengeTemplate(yaml)
	if !ret.OK {
		t.Fatalf("round trip load: %+v", ret)
	}
	content, ok := volumeContent(roundTrip, "/flag")
	if !ok {
		t.Fatalf("virtual machine volume lost: %s", yaml)
	}
	if !strings.Contains(content, "uuid{}") {
		t.Fatalf("virtual machine volume content: %q", content)
	}
	userData := roundTrip.Pods[0].Containers[0].UserData
	if len(userData.WriteFiles) != 1 || !strings.Contains(userData.WriteFiles[0].Content, "flag is uuid{}") {
		t.Fatalf("virtual machine cloud-init write_files lost: %+v", userData)
	}
	if len(userData.SSHAuthorizedKeys) != 1 || len(userData.Users) != 1 {
		t.Fatalf("virtual machine cloud-init user config lost: %+v", userData)
	}
}

const declaredFlagCompose = `x-mode: pod
services:
  web:
    image: nginx:latest
    ports: ["80"]
    environment:
      - FLAG_ENV=uuid{}
    x-flag:
      - name: answer
        value: "static{one}"
    x-volumes:
      - path: /flag
        content: uuid{}
`

func flagBindings(flags []model.ChallengeFlag) []string {
	bindings := make([]string, 0, len(flags))
	for _, flag := range flags {
		bindings = append(bindings, fmt.Sprintf("%s %s %s", flag.Binding.Type, flag.Binding.Target, flag.Value))
	}
	slices.Sort(bindings)
	return bindings
}

// 每种绑定类型都要在 YAML 还原后原样回来。
func TestTemplate2YamlRoundTripsEveryBindingType(t *testing.T) {
	composes := map[string]string{
		"environment, declared and volume": declaredFlagCompose,
		"cloud-init":                       vmVolumeCompose,
	}
	for name, compose := range composes {
		t.Run(name, func(t *testing.T) {
			template, flags, rangeConfig, ret := buildChallengeTemplate(compose)
			if !ret.OK {
				t.Fatalf("compose load: %+v", ret)
			}
			yaml := Template2Yaml(template, flags, rangeConfig)

			_, roundTripFlags, _, ret := buildChallengeTemplate(yaml)
			if !ret.OK {
				t.Fatalf("round trip load: %+v\n%s", ret, yaml)
			}
			if got, want := flagBindings(roundTripFlags), flagBindings(flags); !slices.Equal(got, want) {
				t.Fatalf("bindings after round trip:\n%v\nwant:\n%v\n%s", got, want, yaml)
			}
		})
	}
}

func TestCloudInitConfigDeepCopy(t *testing.T) {
	orig := model.CloudInitConfig{
		SSHAuthorizedKeys: []string{"ssh-ed25519 AAAA"},
		Users: []model.CloudInitUser{{
			Name:              "ctf",
			Groups:            []string{"wheel"},
			Sudo:              []string{"ALL=(ALL) NOPASSWD:ALL"},
			SSHAuthorizedKeys: []string{"ssh-ed25519 BBBB"},
		}},
	}
	copied := orig.DeepCopy()
	copied.SSHAuthorizedKeys[0] = "changed"
	copied.Users[0].Groups[0] = "root"
	copied.Users[0].Sudo[0] = "NONE"
	copied.Users[0].SSHAuthorizedKeys[0] = "changed"

	if orig.SSHAuthorizedKeys[0] != "ssh-ed25519 AAAA" {
		t.Fatalf("top-level ssh_authorized_keys shared backing array: %v", orig.SSHAuthorizedKeys)
	}
	if orig.Users[0].Groups[0] != "wheel" || orig.Users[0].Sudo[0] != "ALL=(ALL) NOPASSWD:ALL" || orig.Users[0].SSHAuthorizedKeys[0] != "ssh-ed25519 BBBB" {
		t.Fatalf("user slices shared backing array: %+v", orig.Users[0])
	}
}
