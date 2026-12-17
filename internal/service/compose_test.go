package service

import (
	"strings"
	"testing"

	"CBCTF/internal/log"
)

func TestComposeValidationRejectsUniquenessViolations(t *testing.T) {
	log.Init()
	cases := map[string]string{
		"duplicated service name": `x-mode: pod
services:
  web:
    image: nginx:latest
    ports: ["80"]
  web:
    image: redis:latest
    ports: ["6379"]
`,
		"duplicated container name": `x-mode: pod
services:
  web:
    image: nginx:latest
    container_name: shared
    ports: ["80"]
  cache:
    image: redis:latest
    container_name: shared
    ports: ["6379"]
`,
		"duplicated environment name": `x-mode: pod
services:
  web:
    image: nginx:latest
    ports: ["80"]
    environment:
      "1invalid": "value"
`,
		"duplicated volume path": `x-mode: pod
services:
  web:
    image: nginx:latest
    ports: ["80"]
    x-volumes:
      - path: /flag
        content: one
      - path: /flag
        content: two
`,
		"duplicated flag name": `x-mode: pod
services:
  web:
    image: nginx:latest
    ports: ["80"]
    x-flag:
      - name: answer
        value: "static{one}"
      - name: answer
        value: "static{two}"
`,
		"duplicated address in one network": `x-mode: vpc
services:
  web:
    image: nginx:latest
    ports: ["80"]
    networks:
      lan: {ipv4_address: 10.1.0.2}
  cache:
    image: redis:latest
    ports: ["6379"]
    networks:
      lan: {ipv4_address: 10.1.0.2}
networks:
  lan:
    ipam:
      config:
        - subnet: 10.1.0.0/24
          gateway: 10.1.0.1
`,
	}
	for name, compose := range cases {
		t.Run(name, func(t *testing.T) {
			if _, _, _, ret := buildChallengeTemplate(compose); ret.OK {
				t.Fatalf("compose accepted: %s", name)
			}
		})
	}
}

func TestComposeValidationRejectsInvalidDeclarations(t *testing.T) {
	log.Init()
	cases := map[string]string{
		"missing image": `x-mode: pod
services:
  web:
    ports: ["80"]
`,
		"missing flag value": `x-mode: pod
services:
  web:
    image: nginx:latest
    ports: ["80"]
    x-flag:
      - name: answer
        value: ""
`,
		"non static flag": `x-mode: pod
services:
  web:
    image: nginx:latest
    ports: ["80"]
    x-flag:
      - name: answer
        value: "uuid{1234}"
`,
		"invalid environment name": `x-mode: pod
services:
  web:
    image: nginx:latest
    ports: ["80"]
    environment:
      "1invalid": "value"
`,
		"missing volume path": `x-mode: pod
services:
  web:
    image: nginx:latest
    ports: ["80"]
    x-volumes:
      - path: ""
        content: one
`,
		"invalid port protocol": `x-mode: pod
services:
  web:
    image: nginx:latest
    ports:
      - target: 80
        published: "80"
        protocol: sctp
`,
		"virtual machine without memory limit": `x-mode: vpc
services:
  guest:
    image: quay.io/kubevirt/fedora-cloud-container-disk-demo:latest
    x-isvm: true
    networks:
      lan: {ipv4_address: 10.1.0.2, mac_address: "02:00:00:00:00:01"}
networks:
  lan:
    ipam:
      config:
        - subnet: 10.1.0.0/24
          gateway: 10.1.0.1
`,
		"multicast mac address": `x-mode: vpc
services:
  guest:
    image: quay.io/kubevirt/fedora-cloud-container-disk-demo:latest
    mem_limit: 1g
    x-isvm: true
    networks:
      lan: {ipv4_address: 10.1.0.2, mac_address: "03:00:00:00:00:01"}
networks:
  lan:
    ipam:
      config:
        - subnet: 10.1.0.0/24
          gateway: 10.1.0.1
`,
	}
	for name, compose := range cases {
		t.Run(name, func(t *testing.T) {
			if _, _, _, ret := buildChallengeTemplate(compose); ret.OK {
				t.Fatalf("compose accepted: %s", name)
			}
		})
	}
}

// 共享 Pod 的容器共用一套网络,同一个端口只能由一个容器发布。
func TestComposeValidationRejectsSharedPodPortConflict(t *testing.T) {
	compose := `x-mode: pod
services:
  web:
    image: nginx:latest
    ports: ["80"]
  cache:
    image: redis:latest
    ports: ["80"]
`
	if _, _, _, ret := buildChallengeTemplate(compose); ret.OK {
		t.Fatal("compose with a shared pod port conflict accepted")
	}
}

// 容器题与靶场题都要有对外端口,选手才进得去。
func TestComposeValidationRequiresAnExposedPort(t *testing.T) {
	compose := `x-mode: pod
services:
  web:
    image: nginx:latest
`
	if _, _, _, ret := buildChallengeTemplate(compose); ret.OK {
		t.Fatal("compose without an exposed port accepted")
	}
}

func TestComposeValidationAcceptsDistinctSharedPodPorts(t *testing.T) {
	compose := `x-mode: pod
services:
  web:
    image: nginx:latest
    ports: ["80"]
  cache:
    image: redis:latest
    ports: ["6379"]
`
	if _, _, _, ret := buildChallengeTemplate(compose); !ret.OK {
		t.Fatalf("compose rejected: %+v", ret)
	}
}

// 网段的子网必须唯一,网关也必须唯一。
func TestComposeValidationRejectsDuplicateSubnetsAndGateways(t *testing.T) {
	cases := map[string]string{
		"duplicate subnet": `x-mode: vpc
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
  dmz:
    ipam:
      config:
        - subnet: 10.1.0.0/24
          gateway: 10.1.0.9
`,
		"duplicate gateway": `x-mode: vpc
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
  dmz:
    ipam:
      config:
        - subnet: 10.2.0.0/24
          gateway: 10.1.0.1
`,
	}
	for name, compose := range cases {
		t.Run(name, func(t *testing.T) {
			if _, _, _, ret := buildChallengeTemplate(compose); ret.OK {
				t.Fatalf("compose accepted: %s", name)
			}
		})
	}
}

// 虚拟机节点不发布端口,只有它一个 service 的题目不需要对外端口。
func TestComposeValidationAcceptsVirtualMachineWithoutPorts(t *testing.T) {
	compose := `x-mode: vpc
services:
  guest:
    image: quay.io/kubevirt/fedora-cloud-container-disk-demo:latest
    mem_limit: 1g
    x-isvm: true
    networks:
      lan: {ipv4_address: 10.1.0.2, mac_address: "02:00:00:00:00:01"}
networks:
  lan:
    ipam:
      config:
        - subnet: 10.1.0.0/24
          gateway: 10.1.0.1
`
	if _, _, _, ret := buildChallengeTemplate(compose); !ret.OK {
		t.Fatalf("compose rejected: %+v", ret)
	}
}

// 共享 Pod 的题目不接受自定义网段,也不允许 service 选择网段。
func TestComposeValidationRejectsNetworkSelectionInPodMode(t *testing.T) {
	compose := `x-mode: pod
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
	if _, _, _, ret := buildChallengeTemplate(compose); ret.OK {
		t.Fatal("compose with a network selection in pod mode accepted")
	}
}

// 端口名只能包含字母、数字、下划线和连字符。
func TestComposeValidationRejectsInvalidPortName(t *testing.T) {
	compose := `x-mode: pod
services:
  web:
    image: nginx:latest
    ports:
      - target: 80
        published: "80 web"
`
	if _, _, _, ret := buildChallengeTemplate(compose); ret.OK {
		t.Fatal("compose with an invalid port name accepted")
	}
}

// 网关必须落在子网内。
func TestComposeValidationRejectsGatewayOutsideSubnet(t *testing.T) {
	compose := strings.Replace(vpcModeCompose, "gateway: 10.1.0.1", "gateway: 10.2.0.1", 1)
	if _, _, _, ret := buildChallengeTemplate(compose); ret.OK {
		t.Fatal("compose with a gateway outside the subnet accepted")
	}
}
