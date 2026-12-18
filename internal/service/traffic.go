package service

import (
	"cmp"
	"context"
	"fmt"
	"net/netip"
	"slices"
	"sort"
	"strconv"
	"strings"
	"time"

	"CBCTF/internal/db"
	"CBCTF/internal/dto"
	"CBCTF/internal/i18n"
	"CBCTF/internal/k8s"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
	"CBCTF/internal/redis"
	"CBCTF/internal/resp"
	"CBCTF/internal/traffic"
)

type trafficNodeAggregate struct {
	ID            string
	Label         string
	IP            string
	Kind          string
	Side          string
	Zone          string
	Service       string
	Services      []string
	Bytes         int64
	Packets       int64
	Connections   int64
	protocolBytes map[string]int64
	processes     map[string]*trafficProcessAggregate
	flows         map[string]bool
}

type trafficEdgeAggregate struct {
	ID            string
	Source        string
	Target        string
	Direction     string
	Kind          string
	SourceService string
	TargetService string
	Bytes         int64
	Packets       int64
	Connections   int64
	protocolBytes map[string]int64
	appBytes      map[string]int64
	processes     map[string]*trafficProcessAggregate
	flows         map[string]bool
}

type trafficProcessAggregate struct {
	Info    traffic.ProcessInfo
	Bytes   int64
	Packets int64
}

type trafficBucketAggregate struct {
	TimestampMs   int64
	Bytes         int64
	Packets       int64
	IngressBytes  int64
	EgressBytes   int64
	InternalBytes int64
	ExternalBytes int64
	flows         map[string]bool
}

type trafficDistributionAggregate struct {
	Bytes   int64
	Packets int64
	flows   map[string]bool
}

type trafficPortAggregate struct {
	Port      string
	Protocol  string
	Direction string
	Service   string
	Bytes     int64
	Packets   int64
	flows     map[string]bool
}

type trafficRegionAggregate struct {
	CountryCode string
	CountryName string
	ASN         *int64
	ASOrg       string
	Bytes       int64
	Packets     int64
	flows       map[string]bool
}

type trafficRankingAggregate struct {
	Label         string
	IP            string
	Bytes         int64
	Packets       int64
	Connections   int64
	DominantProto string
	DominantApp   string
	DominantProc  string
	Direction     string
	Processes     []resp.TrafficProcessResp
}

const DefaultTrafficDurationMs int64 = 1000
const trafficDistributionLimit = 8

func GetTraffic(ctx context.Context, victim model.Victim, form dto.GetTrafficForm) (resp.TrafficTopologyResp, model.RetVal) {
	snapshot, ret := loadTrafficSnapshot(ctx, victim)
	if !ret.OK {
		return resp.TrafficTopologyResp{}, ret
	}
	connections := snapshot.Connections

	// 从 DB 读取该靶机所有已知 IP（不受时间窗口限制）
	ips, ret := db.InitTrafficRepo(db.DB.WithContext(ctx)).GetVictimIPs(victim.ID)
	if !ret.OK {
		return resp.TrafficTopologyResp{}, ret
	}

	if len(connections) == 0 {
		empty := emptyTrafficTopology(victim, form)
		empty.IPs = ips
		empty.SourceIssues = snapshot.SourceIssues
		empty.Files = snapshot.Files
		return empty, model.SuccessRetVal()
	}

	totalDuration := calcTrafficTotalDuration(connections)
	start, end := clampTrafficWindow(form.TimeShift, form.Duration, totalDuration)
	internalIPs := victim.TrafficInternalIPs()
	servicesByIP := collectVictimServicesByIP(victim)
	bucketSize := max(DefaultTrafficDurationMs, (totalDuration+1999)/2000)
	timelineBuckets := buildTrafficTimelineBuckets(connections, internalIPs, bucketSize)
	windowConnections := sliceTrafficConnections(connections, start, end)
	totalPackets := int64(len(windowConnections))

	nodes := make(map[string]*trafficNodeAggregate)
	edges := make(map[string]*trafficEdgeAggregate)
	// Keep configured target nodes present during idle replay windows.
	for ip := range internalIPs {
		services := servicesByIP[ip]
		nodes[ip] = &trafficNodeAggregate{ID: ip, IP: ip, Label: buildTrafficNodeLabel(ip, true, services),
			Kind: "victim", Side: "center", Zone: "victim", Service: dominantTrafficService(services), Services: services,
			protocolBytes: make(map[string]int64), processes: make(map[string]*trafficProcessAggregate), flows: make(map[string]bool)}
	}

	summary := resp.TrafficSummaryResp{}
	allFlows := make(map[string]bool)
	topTalkers := make([]trafficRankingAggregate, 0)
	topEdges := make([]trafficRankingAggregate, 0)

	aggregateTrafficConnections(windowConnections, internalIPs, servicesByIP, nodes, edges, &summary, allFlows)

	summary.PeakTimeMs, summary.PeakBytes = computeTrafficPeak(timelineBuckets)

	nodeList, topTalkers, internalNodeCount, externalNodeCount := buildTrafficNodeList(nodes)
	maxEdgeBytes := maxTrafficEdgeBytes(edges)
	edgeList, topEdges := buildTrafficEdgeList(edges, maxEdgeBytes)
	timeline := buildTrafficTimeline(timelineBuckets)

	summary.InternalNodes = internalNodeCount
	summary.ExternalNodes = externalNodeCount
	summary.VisibleEdges = len(edgeList)
	summary.VisibleNodes = len(nodeList)
	summary.ProcessCount = countTrafficProcesses(windowConnections)
	summary.TotalConnections = len(allFlows)
	protocols, applications, ports, regions := buildTrafficDistributions(windowConnections, internalIPs, servicesByIP)

	return resp.TrafficTopologyResp{
		StartedAt:        connections[0].Time.UTC().Format(time.RFC3339Nano),
		SourceIssues:     snapshot.SourceIssues,
		Files:            snapshot.Files,
		TimelineBucketMs: bucketSize,
		Window: resp.TrafficWindowResp{
			Start:      start,
			End:        end,
			Duration:   end - start,
			Total:      totalDuration,
			TotalCount: totalPackets,
		},
		TotalDuration:   totalDuration,
		AvailableSlices: availableTrafficSlices(totalDuration),
		Center: resp.TrafficCenterResp{
			Label:   buildTrafficCenterLabel(victim),
			Exposed: victim.RemoteAddr(),
		},
		Summary:      summary,
		Nodes:        nodeList,
		Edges:        edgeList,
		Timeline:     timeline,
		TopTalkers:   buildTrafficRankingResp(topTalkers, 6),
		TopEdges:     buildTrafficRankingResp(topEdges, 6),
		IPs:          ips,
		Protocols:    protocols,
		Applications: applications,
		Ports:        ports,
		Regions:      regions,
	}, model.SuccessRetVal()
}

// buildTrafficDistributions aggregates transport protocols, application protocols,
// service ports and GeoIP origins observed in the window.
func buildTrafficDistributions(
	connections []traffic.Connection,
	internalIPs map[string]bool,
	servicesByIP map[string][]string,
) ([]resp.TrafficDistributionResp, []resp.TrafficDistributionResp, []resp.TrafficPortResp, []resp.TrafficRegionResp) {
	protocols := make(map[string]*trafficDistributionAggregate)
	applications := make(map[string]*trafficDistributionAggregate)
	ports := make(map[string]*trafficPortAggregate)
	regions := make(map[string]*trafficRegionAggregate)
	flowPorts := make(map[string]trafficPortFlow)
	flowRegion := make(map[string]string)
	for _, connection := range connections {
		flow := connection.FlowKey()
		size := int64(connection.Size)
		protocol := normalizeTrafficProtocol(connection.Type)
		if protocol != "Unknown" {
			addTrafficDistribution(protocols, protocol, flow, size)
		}
		application := normalizeTrafficSubtype(connection.Subtype)
		if application != "Unknown" {
			addTrafficDistribution(applications, application, flow, size)
		}
		if connection.SrcPort != "" || connection.DstPort != "" {
			meta, seen := flowPorts[flow]
			if !seen {
				meta = resolveTrafficPortFlow(connection, internalIPs, servicesByIP)
				flowPorts[flow] = meta
			}
			if meta.Port != "" {
				key := meta.Protocol + "|" + meta.Direction + "|" + meta.Port + "|" + meta.Service
				item := ports[key]
				if item == nil {
					item = &trafficPortAggregate{Port: meta.Port, Protocol: meta.Protocol, Direction: meta.Direction, Service: meta.Service, flows: make(map[string]bool)}
					ports[key] = item
				}
				item.Bytes += size
				item.Packets++
				item.flows[flow] = true
			}
		}
		if process := connection.Process; process != nil && (process.GeoIPCountryCode != "" || process.GeoIPCountryName != "" || process.GeoIPASOrg != "") {
			key, seen := flowRegion[flow]
			if !seen {
				asn := ""
				if process.GeoIPASN != nil {
					asn = strconv.FormatInt(*process.GeoIPASN, 10)
				}
				key = strings.Join([]string{process.GeoIPCountryCode, process.GeoIPCountryName, asn, process.GeoIPASOrg}, "|")
				flowRegion[flow] = key
				region := regions[key]
				if region == nil {
					region = &trafficRegionAggregate{CountryCode: process.GeoIPCountryCode, CountryName: process.GeoIPCountryName, ASN: process.GeoIPASN, ASOrg: process.GeoIPASOrg, flows: make(map[string]bool)}
					regions[key] = region
				}
			}
			region := regions[key]
			region.Bytes += size
			region.Packets++
			region.flows[flow] = true
		}
	}
	return buildTrafficProtocolResp(protocols), buildTrafficProtocolResp(applications), buildTrafficPortResp(ports), buildTrafficRegionResp(regions)
}

type trafficPortFlow struct {
	Port      string
	Protocol  string
	Direction string
	Service   string
}

func resolveTrafficPortFlow(connection traffic.Connection, internalIPs map[string]bool, servicesByIP map[string][]string) trafficPortFlow {
	port := resolveTrafficServicePort(connection.SrcPort, connection.DstPort)
	protocol := normalizeTrafficProtocol(connection.Type)
	if port == "" || protocol == "Unknown" {
		return trafficPortFlow{}
	}
	serverIP, clientIP := connection.DstIP, connection.SrcIP
	if connection.SrcPort == port && connection.DstPort != port {
		serverIP, clientIP = connection.SrcIP, connection.DstIP
	}
	service := ""
	if internalIPs[serverIP] {
		service = dominantTrafficService(servicesByIP[serverIP])
	}
	return trafficPortFlow{
		Port:      port,
		Protocol:  protocol,
		Direction: trafficDirection(internalIPs[clientIP], internalIPs[serverIP]),
		Service:   service,
	}
}

// resolveTrafficServicePort treats the lower endpoint port as the listening side,
// so ephemeral client ports do not fragment the port distribution.
func resolveTrafficServicePort(srcPort, dstPort string) string {
	if dstPort == "" {
		return srcPort
	}
	if srcPort == "" {
		return dstPort
	}
	src, srcErr := strconv.Atoi(srcPort)
	dst, dstErr := strconv.Atoi(dstPort)
	if srcErr != nil || dstErr != nil {
		return dstPort
	}
	if src < dst {
		return srcPort
	}
	return dstPort
}

func addTrafficDistribution(stats map[string]*trafficDistributionAggregate, name, flow string, size int64) {
	item := stats[name]
	if item == nil {
		item = &trafficDistributionAggregate{flows: make(map[string]bool)}
		stats[name] = item
	}
	item.Bytes += size
	item.Packets++
	item.flows[flow] = true
}

func buildTrafficProtocolResp(stats map[string]*trafficDistributionAggregate) []resp.TrafficDistributionResp {
	names := make([]string, 0, len(stats))
	for name := range stats {
		names = append(names, name)
	}
	slices.SortFunc(names, func(a, b string) int {
		if stats[a].Bytes != stats[b].Bytes {
			return cmp.Compare(stats[b].Bytes, stats[a].Bytes)
		}
		return cmp.Compare(a, b)
	})
	if len(names) > trafficDistributionLimit {
		names = names[:trafficDistributionLimit]
	}
	result := make([]resp.TrafficDistributionResp, 0, len(names))
	for _, name := range names {
		item := stats[name]
		result = append(result, resp.TrafficDistributionResp{Name: name, Bytes: item.Bytes, Packets: item.Packets, Connections: int64(len(item.flows))})
	}
	return result
}

func buildTrafficPortResp(stats map[string]*trafficPortAggregate) []resp.TrafficPortResp {
	items := make([]*trafficPortAggregate, 0, len(stats))
	for _, item := range stats {
		items = append(items, item)
	}
	slices.SortFunc(items, func(a, b *trafficPortAggregate) int {
		if a.Bytes != b.Bytes {
			return cmp.Compare(b.Bytes, a.Bytes)
		}
		if a.Port != b.Port {
			return cmp.Compare(a.Port, b.Port)
		}
		return cmp.Compare(a.Protocol+"|"+a.Direction+"|"+a.Service, b.Protocol+"|"+b.Direction+"|"+b.Service)
	})
	if len(items) > trafficDistributionLimit {
		items = items[:trafficDistributionLimit]
	}
	result := make([]resp.TrafficPortResp, 0, len(items))
	for _, item := range items {
		result = append(result, resp.TrafficPortResp{
			Port: item.Port, Protocol: item.Protocol, Direction: item.Direction, Service: item.Service,
			Bytes: item.Bytes, Packets: item.Packets, Connections: int64(len(item.flows)),
		})
	}
	return result
}

func buildTrafficRegionResp(stats map[string]*trafficRegionAggregate) []resp.TrafficRegionResp {
	keys := make([]string, 0, len(stats))
	for key := range stats {
		keys = append(keys, key)
	}
	slices.SortFunc(keys, func(a, b string) int {
		if stats[a].Bytes != stats[b].Bytes {
			return cmp.Compare(stats[b].Bytes, stats[a].Bytes)
		}
		return cmp.Compare(a, b)
	})
	if len(keys) > trafficDistributionLimit {
		keys = keys[:trafficDistributionLimit]
	}
	result := make([]resp.TrafficRegionResp, 0, len(keys))
	for _, key := range keys {
		item := stats[key]
		result = append(result, resp.TrafficRegionResp{
			CountryCode: item.CountryCode, CountryName: item.CountryName, ASN: item.ASN, ASOrg: item.ASOrg,
			Bytes: item.Bytes, Packets: item.Packets, Connections: int64(len(item.flows)),
		})
	}
	return result
}

// aggregateTrafficConnections 把窗口内的连接汇总进节点、边与流量统计。
func aggregateTrafficConnections(
	connections []traffic.Connection,
	internalIPs map[string]bool,
	servicesByIP map[string][]string,
	nodes map[string]*trafficNodeAggregate,
	edges map[string]*trafficEdgeAggregate,
	summary *resp.TrafficSummaryResp,
	allFlows map[string]bool,
) {
	for _, connection := range connections {
		packetBytes := int64(connection.Size)
		summary.TotalBytes += packetBytes
		summary.TotalPackets++

		srcInternal := internalIPs[connection.SrcIP]
		dstInternal := internalIPs[connection.DstIP]

		direction := trafficDirection(srcInternal, dstInternal)
		switch direction {
		case "ingress":
			summary.IngressBytes += packetBytes
		case "egress":
			summary.EgressBytes += packetBytes
		case "internal":
			summary.InternalBytes += packetBytes
		default:
			summary.ExternalBytes += packetBytes
		}

		protocol := normalizeTrafficProtocol(connection.Type)
		app := normalizeTrafficSubtype(connection.Subtype)

		edgeID := fmt.Sprintf("%s>%s#%s", connection.SrcIP, connection.DstIP, direction)
		edge := edges[edgeID]
		if edge == nil {
			edge = &trafficEdgeAggregate{
				ID:            edgeID,
				Source:        connection.SrcIP,
				Target:        connection.DstIP,
				Direction:     direction,
				Kind:          trafficEdgeKind(srcInternal, dstInternal),
				SourceService: dominantTrafficService(servicesByIP[connection.SrcIP]),
				TargetService: dominantTrafficService(servicesByIP[connection.DstIP]),
				protocolBytes: make(map[string]int64),
				appBytes:      make(map[string]int64),
				processes:     make(map[string]*trafficProcessAggregate),
				flows:         make(map[string]bool),
			}
			edges[edgeID] = edge
		}
		edge.Bytes += packetBytes
		edge.Packets++
		flow := connection.FlowKey()
		allFlows[flow] = true
		edge.flows[flow] = true
		edge.Connections = int64(len(edge.flows))
		edge.protocolBytes[protocol] += packetBytes
		edge.appBytes[app] += packetBytes
		addTrafficProcess(edge.processes, connection.Process, packetBytes)

		for _, ip := range []string{connection.SrcIP, connection.DstIP} {
			services := servicesByIP[ip]
			node := nodes[ip]
			if node == nil {
				node = &trafficNodeAggregate{
					ID:            ip,
					Label:         buildTrafficNodeLabel(ip, internalIPs[ip], services),
					IP:            ip,
					Kind:          trafficNodeKind(internalIPs[ip]),
					Side:          trafficNodeSide(ip, srcInternal, dstInternal, internalIPs),
					Zone:          trafficNodeZone(ip, internalIPs),
					Service:       dominantTrafficService(services),
					Services:      services,
					protocolBytes: make(map[string]int64),
					processes:     make(map[string]*trafficProcessAggregate),
					flows:         make(map[string]bool),
				}
				nodes[ip] = node
			}
			node.Bytes += packetBytes
			node.Packets++
			node.flows[flow] = true
			node.Connections = int64(len(node.flows))
			node.protocolBytes[protocol] += packetBytes
			addTrafficProcess(node.processes, connection.Process, packetBytes)
		}
	}
}

// buildTrafficNodeList 把节点汇总渲染成响应,并挑出外部节点里的流量排行。
func buildTrafficNodeList(nodes map[string]*trafficNodeAggregate) ([]resp.TrafficNodeResp, []trafficRankingAggregate, int, int) {
	nodeList := make([]resp.TrafficNodeResp, 0, len(nodes))
	topTalkers := make([]trafficRankingAggregate, 0)
	internalNodeCount := 0
	externalNodeCount := 0
	for _, node := range nodes {
		protocols := sortTrafficProtocolKeys(node.protocolBytes)
		processes := buildTrafficProcessResp(node.processes, 4)
		dominantProc := dominantTrafficProcess(processes)
		nodeList = append(nodeList, resp.TrafficNodeResp{
			ID:            node.ID,
			Label:         node.Label,
			IP:            node.IP,
			Kind:          node.Kind,
			Side:          node.Side,
			Zone:          node.Zone,
			Service:       node.Service,
			Services:      node.Services,
			Bytes:         node.Bytes,
			Packets:       node.Packets,
			Connections:   node.Connections,
			Protocols:     protocols,
			DominantProto: dominantTrafficKey(node.protocolBytes),
			DominantProc:  dominantProc,
			Processes:     processes,
		})
		if node.Kind == "victim" {
			internalNodeCount++
			continue
		}
		externalNodeCount++
		topTalkers = append(topTalkers, trafficRankingAggregate{
			Label:         node.Label,
			IP:            node.IP,
			Bytes:         node.Bytes,
			Packets:       node.Packets,
			Connections:   node.Connections,
			DominantProto: dominantTrafficKey(node.protocolBytes),
			DominantProc:  dominantProc,
			Processes:     processes,
		})
	}
	slices.SortFunc(nodeList, func(a, b resp.TrafficNodeResp) int {
		if a.Kind != b.Kind {
			return cmp.Compare(a.Kind, b.Kind)
		}
		if a.Bytes != b.Bytes {
			return cmp.Compare(b.Bytes, a.Bytes)
		}
		return cmp.Compare(a.IP, b.IP)
	})
	slices.SortFunc(topTalkers, func(a, b trafficRankingAggregate) int {
		if a.Bytes != b.Bytes {
			return cmp.Compare(b.Bytes, a.Bytes)
		}
		return cmp.Compare(a.IP, b.IP)
	})
	return nodeList, topTalkers, internalNodeCount, externalNodeCount
}

// maxTrafficEdgeBytes 是边上流量最大的那条,边的权重以它为基准。
func maxTrafficEdgeBytes(edges map[string]*trafficEdgeAggregate) int64 {
	maxBytes := int64(1)
	for _, edge := range edges {
		if edge.Bytes > maxBytes {
			maxBytes = edge.Bytes
		}
	}
	return maxBytes
}

// buildTrafficEdgeList 把边汇总渲染成响应,并挑出流量排行。
func buildTrafficEdgeList(edges map[string]*trafficEdgeAggregate, maxEdgeBytes int64) ([]resp.TrafficEdgeResp, []trafficRankingAggregate) {
	edgeList := make([]resp.TrafficEdgeResp, 0, len(edges))
	topEdges := make([]trafficRankingAggregate, 0, len(edges))
	for _, edge := range edges {
		protocols := sortTrafficProtocolKeys(edge.protocolBytes)
		dominantProto := dominantTrafficKey(edge.protocolBytes)
		dominantApp := dominantTrafficKey(edge.appBytes)
		processes := buildTrafficProcessResp(edge.processes, 4)
		dominantProc := dominantTrafficProcess(processes)
		edgeList = append(edgeList, resp.TrafficEdgeResp{
			ID:            edge.ID,
			Source:        edge.Source,
			Target:        edge.Target,
			Direction:     edge.Direction,
			Kind:          edge.Kind,
			SourceService: edge.SourceService,
			TargetService: edge.TargetService,
			Bytes:         edge.Bytes,
			Packets:       edge.Packets,
			Connections:   edge.Connections,
			Weight:        float64(edge.Bytes) / float64(maxEdgeBytes),
			Intensity:     trafficIntensity(edge.Bytes, maxEdgeBytes),
			Protocols:     protocols,
			DominantProto: dominantProto,
			DominantApp:   dominantApp,
			DominantProc:  dominantProc,
			Processes:     processes,
		})
		topEdges = append(topEdges, trafficRankingAggregate{
			Label:         fmt.Sprintf("%s -> %s", edge.Source, edge.Target),
			IP:            edge.ID,
			Bytes:         edge.Bytes,
			Packets:       edge.Packets,
			Connections:   edge.Connections,
			DominantProto: dominantProto,
			DominantApp:   dominantApp,
			DominantProc:  dominantProc,
			Direction:     edge.Direction,
			Processes:     processes,
		})
	}
	slices.SortFunc(edgeList, func(a, b resp.TrafficEdgeResp) int {
		if a.Bytes != b.Bytes {
			return cmp.Compare(b.Bytes, a.Bytes)
		}
		return cmp.Compare(a.ID, b.ID)
	})
	slices.SortFunc(topEdges, func(a, b trafficRankingAggregate) int {
		if a.Bytes != b.Bytes {
			return cmp.Compare(b.Bytes, a.Bytes)
		}
		return cmp.Compare(a.Label, b.Label)
	})
	return edgeList, topEdges
}

// buildTrafficTimeline 按时间排列流量分桶。
func buildTrafficTimeline(buckets map[int64]*trafficBucketAggregate) []resp.TrafficTimelineBucketResp {
	timeline := make([]resp.TrafficTimelineBucketResp, 0, len(buckets))
	timestamps := make([]int64, 0, len(buckets))
	for timestampMs := range buckets {
		timestamps = append(timestamps, timestampMs)
	}
	slices.Sort(timestamps)
	for _, timestampMs := range timestamps {
		bucket := buckets[timestampMs]
		timeline = append(timeline, resp.TrafficTimelineBucketResp{
			TimestampMs:   bucket.TimestampMs,
			Bytes:         bucket.Bytes,
			Packets:       bucket.Packets,
			Connections:   int64(len(bucket.flows)),
			IngressBytes:  bucket.IngressBytes,
			EgressBytes:   bucket.EgressBytes,
			InternalBytes: bucket.InternalBytes,
			ExternalBytes: bucket.ExternalBytes,
		})
	}
	return timeline
}

func loadTrafficSnapshot(ctx context.Context, victim model.Victim) (traffic.PcapDirResult, model.RetVal) {
	ctx, cancel := context.WithTimeout(ctx, time.Minute)
	defer cancel()
	snapshot, ret := redis.GetTraffic(ctx, victim)
	if ret.OK && snapshot != nil {
		return *snapshot, ret
	}
	result, err := traffic.ReadPcapDir(ctx, victim.TrafficBasePath(), victim.TrafficProxyPorts())
	if err != nil {
		return traffic.PcapDirResult{}, model.FailRetVal(i18n.Model.File.ReadPcapError, "Traffic", victim.TrafficBasePath(), err)
	}
	if ret = redis.StoreTraffic(ctx, victim, &result); !ret.OK {
		log.Logger.Warningf("Traffic cache unavailable: victim_id=%d reason=%v", victim.ID, ret)
	}
	return result, model.SuccessRetVal()
}

func emptyTrafficTopology(victim model.Victim, form dto.GetTrafficForm) resp.TrafficTopologyResp {
	duration := form.Duration
	if duration <= 0 {
		duration = DefaultTrafficDurationMs
	}
	nodes := make([]resp.TrafficNodeResp, 0)
	services := collectVictimServicesByIP(victim)
	for ip := range victim.TrafficInternalIPs() {
		nodes = append(nodes, resp.TrafficNodeResp{ID: ip, IP: ip, Label: buildTrafficNodeLabel(ip, true, services[ip]),
			Kind: "victim", Side: "center", Zone: "victim", Service: dominantTrafficService(services[ip]), Services: services[ip], Protocols: []string{}})
	}
	slices.SortFunc(nodes, func(a, b resp.TrafficNodeResp) int { return cmp.Compare(a.IP, b.IP) })
	return resp.TrafficTopologyResp{
		Window: resp.TrafficWindowResp{
			Start:    form.TimeShift,
			End:      form.TimeShift + duration,
			Duration: duration,
			Total:    0,
		},
		TotalDuration:   0,
		AvailableSlices: []int64{1000, 5000, 15000, 30000, 60000},
		Center: resp.TrafficCenterResp{
			Label:   buildTrafficCenterLabel(victim),
			Exposed: victim.RemoteAddr(),
		},
		Summary:      resp.TrafficSummaryResp{InternalNodes: len(nodes), VisibleNodes: len(nodes)},
		Nodes:        nodes,
		Edges:        make([]resp.TrafficEdgeResp, 0),
		Timeline:     make([]resp.TrafficTimelineBucketResp, 0),
		TopTalkers:   make([]resp.TrafficRankingResp, 0),
		TopEdges:     make([]resp.TrafficRankingResp, 0),
		Protocols:    make([]resp.TrafficDistributionResp, 0),
		Applications: make([]resp.TrafficDistributionResp, 0),
		Ports:        make([]resp.TrafficPortResp, 0),
		Regions:      make([]resp.TrafficRegionResp, 0),
	}
}

func calcTrafficTotalDuration(connections []traffic.Connection) int64 {
	if len(connections) == 0 {
		return 0
	}
	durationMs := connections[len(connections)-1].Time.Sub(connections[0].Time).Milliseconds()
	return durationMs + 1
}

func clampTrafficWindow(start, duration, total int64) (int64, int64) {
	if start < 0 {
		start = 0
	}
	if duration <= 0 {
		duration = DefaultTrafficDurationMs
	}
	if total > 0 && start > total {
		start = total
	}
	end := start + min(duration, max(0, total-start))
	return start, end
}

func sliceTrafficConnections(connections []traffic.Connection, start, end int64) []traffic.Connection {
	if len(connections) == 0 {
		return make([]traffic.Connection, 0)
	}
	first := sort.Search(len(connections), func(i int) bool { return connections[i].TimeShift.Milliseconds() >= start })
	last := sort.Search(len(connections), func(i int) bool { return connections[i].TimeShift.Milliseconds() >= end })
	return connections[first:last]
}

func buildTrafficTimelineBuckets(
	connections []traffic.Connection,
	internalIPs map[string]bool,
	bucketSizeMs int64,
) map[int64]*trafficBucketAggregate {
	if bucketSizeMs <= 0 {
		bucketSizeMs = DefaultTrafficDurationMs
	}
	buckets := make(map[int64]*trafficBucketAggregate)
	for _, connection := range connections {
		packetBytes := int64(connection.Size)
		timestampMs := connection.TimeShift.Milliseconds()
		bucketStart := (timestampMs / bucketSizeMs) * bucketSizeMs
		bucket := buckets[bucketStart]
		if bucket == nil {
			bucket = &trafficBucketAggregate{TimestampMs: bucketStart, flows: make(map[string]bool)}
			buckets[bucketStart] = bucket
		}
		bucket.Bytes += packetBytes
		bucket.Packets++
		bucket.flows[connection.FlowKey()] = true

		srcInternal := internalIPs[connection.SrcIP]
		dstInternal := internalIPs[connection.DstIP]
		switch trafficDirection(srcInternal, dstInternal) {
		case "ingress":
			bucket.IngressBytes += packetBytes
		case "egress":
			bucket.EgressBytes += packetBytes
		case "internal":
			bucket.InternalBytes += packetBytes
		default:
			bucket.ExternalBytes += packetBytes
		}
	}
	return buckets
}

func collectVictimServicesByIP(victim model.Victim) map[string][]string {
	servicesByIP := make(map[string][]string)
	for _, pod := range victim.Pods {
		addPodServicesByIP(servicesByIP, pod.Spec)
	}
	for _, podSpec := range victim.Spec.Pods {
		addPodServicesByIP(servicesByIP, podSpec)
	}
	for ip, services := range servicesByIP {
		servicesByIP[ip] = uniqueSortedTrafficServices(services)
	}
	return servicesByIP
}

func addPodServicesByIP(servicesByIP map[string][]string, podSpec model.PodSpec) {
	services := make([]string, 0, len(podSpec.Containers))
	for _, container := range podSpec.Containers {
		name := strings.TrimSpace(container.Name)
		if name == "" || isTrafficInfraContainer(name) {
			continue
		}
		services = append(services, name)
	}
	if len(services) == 0 {
		return
	}
	for _, network := range podSpec.Networks {
		ip := network.Attachment.IP
		if prefix, err := netip.ParsePrefix(ip); err == nil {
			ip = prefix.Addr().String()
		}
		if ip = traffic.NormalizeTrafficIP(ip); ip != "" {
			servicesByIP[ip] = append(servicesByIP[ip], services...)
		}
	}
}

func isTrafficInfraContainer(name string) bool {
	switch strings.ToLower(strings.TrimSpace(name)) {
	case k8s.CaptureContainerName, k8s.NginxContainerName, k8s.FrpcContainerName:
		return true
	default:
		return false
	}
}

func uniqueSortedTrafficServices(services []string) []string {
	seen := make(map[string]bool)
	result := make([]string, 0, len(services))
	for _, service := range services {
		service = strings.TrimSpace(service)
		if service == "" || seen[service] {
			continue
		}
		seen[service] = true
		result = append(result, service)
	}
	slices.Sort(result)
	return result
}

func dominantTrafficService(services []string) string {
	if len(services) == 0 {
		return ""
	}
	return services[0]
}

func trafficDirection(srcInternal, dstInternal bool) string {
	switch {
	case !srcInternal && dstInternal:
		return "ingress"
	case srcInternal && !dstInternal:
		return "egress"
	case srcInternal:
		return "internal"
	default:
		return "external"
	}
}

func trafficEdgeKind(srcInternal, dstInternal bool) string {
	switch {
	case srcInternal && dstInternal:
		return "internal"
	case srcInternal || dstInternal:
		return "boundary"
	default:
		return "external"
	}
}

func buildTrafficNodeLabel(ip string, internal bool, services []string) string {
	if len(services) > 0 {
		return fmt.Sprintf("%s %s", dominantTrafficService(services), ip)
	}
	if internal {
		return fmt.Sprintf("Victim %s", ip)
	}
	if parsed, err := netip.ParseAddr(ip); err == nil {
		if parsed.IsLoopback() {
			return "Loopback"
		}
		if parsed.IsPrivate() {
			return fmt.Sprintf("Private %s", ip)
		}
		if parsed.IsMulticast() {
			return fmt.Sprintf("Multicast %s", ip)
		}
	}
	return ip
}

func trafficNodeKind(internal bool) string {
	if internal {
		return "victim"
	}
	return "peer"
}

func trafficNodeSide(ip string, srcInternal, dstInternal bool, internalIPs map[string]bool) string {
	if internalIPs[ip] {
		return "center"
	}
	if !srcInternal && dstInternal && !internalIPs[ip] {
		return "left"
	}
	if srcInternal && !dstInternal && !internalIPs[ip] {
		return "right"
	}
	return "orbit"
}

func trafficNodeZone(ip string, internalIPs map[string]bool) string {
	if internalIPs[ip] {
		return "victim"
	}
	parsed, err := netip.ParseAddr(ip)
	if err != nil {
		return "external"
	}
	switch {
	case parsed.IsPrivate():
		return "private"
	case parsed.IsLoopback():
		return "loopback"
	default:
		return "external"
	}
}

func normalizeTrafficProtocol(protocol string) string {
	protocol = strings.TrimSpace(protocol)
	if protocol == "" {
		return "Unknown"
	}
	return strings.ToUpper(protocol)
}

func normalizeTrafficSubtype(subtype string) string {
	subtype = strings.TrimSpace(subtype)
	if subtype == "" {
		return "Unknown"
	}
	subtype = strings.TrimPrefix(subtype, "LayerType")
	return strings.ToUpper(subtype)
}

func dominantTrafficKey(items map[string]int64) string {
	if len(items) == 0 {
		return ""
	}
	type kv struct {
		Key   string
		Value int64
	}
	ordered := make([]kv, 0, len(items))
	for key, value := range items {
		ordered = append(ordered, kv{Key: key, Value: value})
	}
	slices.SortFunc(ordered, func(a, b kv) int {
		if a.Value != b.Value {
			return cmp.Compare(b.Value, a.Value)
		}
		return cmp.Compare(a.Key, b.Key)
	})
	return ordered[0].Key
}

func sortTrafficProtocolKeys(items map[string]int64) []string {
	keys := make([]string, 0, len(items))
	for key := range items {
		keys = append(keys, key)
	}
	slices.SortFunc(keys, func(a, b string) int {
		if items[a] != items[b] {
			return cmp.Compare(items[b], items[a])
		}
		return cmp.Compare(a, b)
	})
	return keys
}

func addTrafficProcess(items map[string]*trafficProcessAggregate, process *traffic.ProcessInfo, bytes int64) {
	if items == nil || process == nil {
		return
	}
	key := trafficProcessKey(*process)
	if key == "" {
		return
	}
	item := items[key]
	if item == nil {
		info := *process
		item = &trafficProcessAggregate{Info: info}
		items[key] = item
	}
	item.Bytes += bytes
	item.Packets++
}

func trafficProcessKey(process traffic.ProcessInfo) string {
	pid := ""
	if process.PID != nil {
		pid = strconv.FormatInt(*process.PID, 10)
	}
	name := strings.TrimSpace(process.ProcessName)
	if pid == "" && name == "" {
		return ""
	}
	return pid + ":" + name
}

func buildTrafficProcessResp(items map[string]*trafficProcessAggregate, limit int) []resp.TrafficProcessResp {
	if len(items) == 0 {
		return nil
	}
	processes := make([]*trafficProcessAggregate, 0, len(items))
	for _, item := range items {
		processes = append(processes, item)
	}
	slices.SortFunc(processes, func(a, b *trafficProcessAggregate) int {
		if a.Bytes != b.Bytes {
			return cmp.Compare(b.Bytes, a.Bytes)
		}
		return cmp.Compare(trafficProcessKey(a.Info), trafficProcessKey(b.Info))
	})
	if limit <= 0 || len(processes) < limit {
		limit = len(processes)
	}
	result := make([]resp.TrafficProcessResp, 0, limit)
	for i := 0; i < limit; i++ {
		process := processes[i]
		result = append(result, resp.TrafficProcessResp{
			PID:              process.Info.PID,
			ProcessName:      process.Info.ProcessName,
			Bytes:            process.Bytes,
			Packets:          process.Packets,
			BytesSent:        process.Info.BytesSent,
			BytesReceived:    process.Info.BytesReceived,
			GeoIPCountryCode: process.Info.GeoIPCountryCode,
			GeoIPCountryName: process.Info.GeoIPCountryName,
			GeoIPASN:         process.Info.GeoIPASN,
			GeoIPASOrg:       process.Info.GeoIPASOrg,
			GeoIPCity:        process.Info.GeoIPCity,
			GeoIPPostalCode:  process.Info.GeoIPPostalCode,
		})
	}
	return result
}

func dominantTrafficProcess(processes []resp.TrafficProcessResp) string {
	if len(processes) == 0 {
		return ""
	}
	if processes[0].ProcessName != "" {
		return processes[0].ProcessName
	}
	if processes[0].PID != nil {
		return "PID " + strconv.FormatInt(*processes[0].PID, 10)
	}
	return ""
}

func countTrafficProcesses(connections []traffic.Connection) int {
	seen := make(map[string]bool)
	for _, connection := range connections {
		if connection.Process == nil {
			continue
		}
		key := trafficProcessKey(*connection.Process)
		if key != "" {
			seen[key] = true
		}
	}
	return len(seen)
}

func trafficIntensity(bytes, maxBytes int64) float64 {
	if maxBytes <= 0 {
		return 0
	}
	intensity := float64(bytes) / float64(maxBytes)
	if intensity < 0.15 {
		return 0.15
	}
	if intensity > 1 {
		return 1
	}
	return intensity
}

func computeTrafficPeak(buckets map[int64]*trafficBucketAggregate) (int64, int64) {
	peakTimeMs := int64(0)
	peakBytes := int64(0)
	for timestampMs, bucket := range buckets {
		if bucket.Bytes > peakBytes || (bucket.Bytes == peakBytes && timestampMs < peakTimeMs) {
			peakTimeMs = timestampMs
			peakBytes = bucket.Bytes
		}
	}
	return peakTimeMs, peakBytes
}

func availableTrafficSlices(totalDuration int64) []int64 {
	base := []int64{1000, 5000, 15000, 30000, 60000}
	if totalDuration <= 0 {
		return base
	}
	list := make([]int64, 0, len(base)+1)
	for _, candidate := range base {
		if candidate <= totalDuration {
			list = append(list, candidate)
		}
	}
	if len(list) == 0 {
		list = append(list, totalDuration)
	} else if list[len(list)-1] != totalDuration {
		list = append(list, totalDuration)
	}
	return list
}

func buildTrafficCenterLabel(victim model.Victim) string {
	if victim.ChallengeID > 0 {
		return "Victim #" + strconv.FormatUint(uint64(victim.ID), 10)
	}
	return "Instance #" + strconv.FormatUint(uint64(victim.ID), 10)
}

func buildTrafficRankingResp(items []trafficRankingAggregate, limit int) []resp.TrafficRankingResp {
	if limit <= 0 || len(items) < limit {
		limit = len(items)
	}
	result := make([]resp.TrafficRankingResp, 0, limit)
	for i := 0; i < limit; i++ {
		item := items[i]
		result = append(result, resp.TrafficRankingResp{
			Label:         item.Label,
			IP:            item.IP,
			Bytes:         item.Bytes,
			Packets:       item.Packets,
			Connections:   item.Connections,
			DominantProto: item.DominantProto,
			DominantApp:   item.DominantApp,
			DominantProc:  item.DominantProc,
			Direction:     item.Direction,
			Processes:     item.Processes,
		})
	}
	return result
}
