package service

import (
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
}
