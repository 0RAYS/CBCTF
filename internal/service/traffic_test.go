package service

import (
	"math"
	"testing"
	"time"

	"CBCTF/internal/model"
	"CBCTF/internal/traffic"
)

func TestTrafficReplayWindows(t *testing.T) {
	connections := []traffic.Connection{{TimeShift: 0}, {TimeShift: 999 * time.Microsecond}, {TimeShift: time.Millisecond}, {TimeShift: 2 * time.Millisecond}}
	if got := sliceTrafficConnections(connections, 0, 1); len(got) != 2 {
		t.Fatalf("window boundary duplicated or omitted packets: %+v", got)
	}
	if got := sliceTrafficConnections(connections, 1, 2); len(got) != 1 {
		t.Fatalf("next window: %+v", got)
	}
	if got := sliceTrafficConnections(connections, 3, 3); len(got) != 0 {
		t.Fatal("empty window must stay empty")
	}
	start, end := clampTrafficWindow(1, math.MaxInt64, 10)
	if start != 1 || end != 10 {
		t.Fatalf("overflow: %d %d", start, end)
	}
}

func TestTrafficDirectionAndKnownIPs(t *testing.T) {
	if trafficDirection(false, false) != "external" || trafficDirection(true, true) != "internal" {
		t.Fatal("external peers classified as internal")
	}
	victim := model.Victim{Endpoints: model.Endpoints{{IP: "::ffff:10.0.0.2"}}, ExposedEndpoints: model.Endpoints{{IP: "8.8.8.8"}}}
	ips := victim.TrafficInternalIPs()
	if !ips["10.0.0.2"] || ips["8.8.8.8"] {
		t.Fatalf("incorrect target IP attribution: %+v", ips)
	}
}

func TestTrafficDistributionsAggregateDirectionsPortsAndRegions(t *testing.T) {
	asn := int64(13335)
	geo := &traffic.ProcessInfo{GeoIPCountryCode: "US", GeoIPCountryName: "United States", GeoIPASN: &asn, GeoIPASOrg: "Cloudflare"}
	internalIPs := map[string]bool{"10.0.0.2": true, "10.0.0.3": true}
	services := map[string][]string{"10.0.0.2": {"web"}}
	connections := []traffic.Connection{
		{SrcIP: "8.8.8.8", DstIP: "10.0.0.2", SrcPort: "50000", DstPort: "8080", Type: "TCP", Subtype: "HTTP", Size: 100, Process: geo},
		{SrcIP: "10.0.0.2", DstIP: "8.8.8.8", SrcPort: "8080", DstPort: "50000", Type: "TCP", Subtype: "HTTP", Size: 40},
		{SrcIP: "10.0.0.2", DstIP: "8.8.8.8", SrcPort: "51000", DstPort: "53", Type: "UDP", Subtype: "DNS", Size: 60, Process: geo},
		{SrcIP: "8.8.8.8", DstIP: "10.0.0.2", SrcPort: "53", DstPort: "51000", Type: "UDP", Subtype: "DNS", Size: 90},
		{SrcIP: "10.0.0.2", DstIP: "10.0.0.3", SrcPort: "40000", DstPort: "9000", Type: "TCP", Size: 30},
	}
	protocols, applications, ports, regions := buildTrafficDistributions(connections, internalIPs, services)
	if len(protocols) != 2 || protocols[0].Name != "TCP" || protocols[0].Bytes != 170 || protocols[0].Connections != 2 {
		t.Fatalf("protocols: %+v", protocols)
	}
	if len(applications) != 2 || applications[0].Name != "DNS" || applications[0].Connections != 1 {
		t.Fatalf("applications: %+v", applications)
	}
	if len(ports) != 3 {
		t.Fatalf("ports: %+v", ports)
	}
	byPort := make(map[string]int)
	for _, port := range ports {
		byPort[port.Port+"|"+port.Direction+"|"+port.Service] = int(port.Connections)
	}
	if byPort["53|egress|"] != 1 || byPort["8080|ingress|web"] != 1 || byPort["9000|internal|"] != 1 {
		t.Fatalf("port aggregation: %+v", ports)
	}
	for _, port := range ports {
		if port.Port == "8080" && port.Bytes != 140 {
			t.Fatalf("ingress flow bytes: %+v", port)
		}
	}
	if len(regions) != 1 || regions[0].CountryCode != "US" || regions[0].Bytes != 160 || regions[0].Connections != 2 {
		t.Fatalf("regions: %+v", regions)
	}
}

func TestTrafficTimelineBucketsTrackDirectionsAndFlows(t *testing.T) {
	internalIPs := map[string]bool{"10.0.0.2": true}
	connections := []traffic.Connection{
		{SrcIP: "8.8.8.8", DstIP: "10.0.0.2", SrcPort: "50000", DstPort: "8080", Type: "TCP", Size: 100, TimeShift: 0},
		{SrcIP: "10.0.0.2", DstIP: "8.8.8.8", SrcPort: "8080", DstPort: "50000", Type: "TCP", Size: 40, TimeShift: 100 * time.Millisecond},
		{SrcIP: "10.0.0.2", DstIP: "1.1.1.1", SrcPort: "51000", DstPort: "53", Type: "UDP", Size: 60, TimeShift: 1200 * time.Millisecond},
	}
	buckets := buildTrafficTimelineBuckets(connections, internalIPs, 1000)
	first := buckets[0]
	if first == nil || first.IngressBytes != 100 || first.EgressBytes != 40 || len(first.flows) != 1 {
		t.Fatalf("first bucket: %+v", first)
	}
	second := buckets[1000]
	if second == nil || second.ExternalBytes != 0 || second.Bytes != 60 || second.EgressBytes != 60 || len(second.flows) != 1 {
		t.Fatalf("second bucket: %+v", second)
	}
}
