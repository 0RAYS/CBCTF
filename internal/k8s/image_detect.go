package k8s

import (
	"context"
	"fmt"
	"maps"
	"slices"
	"strings"
	"time"

	corev1 "k8s.io/api/core/v1"
	"k8s.io/client-go/tools/cache"

	"CBCTF/internal/log"
	"CBCTF/internal/utils"
)

const (
	// detectLabel marks the probe Jobs of one detection run.
	detectLabel = "cbctf.io/detect"
	// detectionChunkSize keeps one probe Job within the cluster container limit.
	detectionChunkSize = 5
	// nodeImageReportLimit is the number of images the kubelet reports in
	// node.status.images. A node below the limit reports every image it holds,
	// a node at the limit only reports its largest images.
	nodeImageReportLimit = 50
	// detectionProbeTimeout bounds how long a probe may answer. A probe whose
	// image the node does not hold stays pending instead of failing, so the
	// run gives up on it quickly and reports the image as unverified.
	detectionProbeTimeout = 120 * time.Second
	// detectionProbeDeadline cleans up a probe that never answers. It outlives
	// detectionProbeTimeout so a probe that is about to answer is not cut off.
	detectionProbeDeadline = 150
)

// NodeImages is what a detection run found on one node.
// Present holds the images the node holds.
// Absent holds the images the node does not hold.
// Unverified holds the images the probe did not answer for.
// Digests holds the digest the node holds an image by.
type NodeImages struct {
	Node       string
	Present    []string
	Absent     []string
	Unverified []string
	Digests    map[string]string
}

// DetectNodeImages determines the images of every node from three sources:
// the image list the node reports, the images the node already runs and a
// probe with imagePullPolicy: Never.
//
// A node that holds few images reports all of them, so its list decides the
// result without a probe. The kubelet truncates the list of a busy node to its
// largest images, so there the list and the running Pods only prove presence,
// while a probe proves the rest: a probe container only starts when the node
// already holds the image, so a started container proves presence and
// ErrImageNeverPull proves absence. The probe never contacts a registry, so it
// never changes the node.
func DetectNodeImages(ctx context.Context, images []string, nodes []*corev1.Node, progress *RunProgress) ([]NodeImages, error) {
	probes := make([]string, 0, len(images))
	for _, image := range images {
		if image = NormalizeImage(image); image != "" {
			probes = append(probes, image)
		}
	}
	slices.Sort(probes)
	probes = slices.Compact(probes)
	progress.Info("Detecting %d images on %d nodes", len(probes), len(nodes))
	detections := make([]NodeImages, 0, len(nodes))
	for _, node := range nodes {
		detections = append(detections, NodeImages{
			Node:       node.Name,
			Present:    []string{},
			Absent:     []string{},
			Unverified: []string{},
		})
	}
	if len(probes) == 0 || len(nodes) == 0 {
		return detections, nil
	}

	pods, err := cachedObjects(ctx, "pods")
	if err != nil {
		return nil, err
	}
	running := podImagesByNode(pods)
	present := make(map[string]map[string]struct{}, len(nodes))
	absent := make(map[string]map[string]struct{}, len(nodes))
	pending := make(map[pullTarget]bool)
	probesByNode := make(map[string][]string)
	for _, node := range nodes {
		held := nodeImageSet(node)
		for image := range running[node.Name] {
			held[image] = struct{}{}
		}
		present[node.Name] = held
		unresolved := make([]string, 0, len(probes))
		for _, image := range probes {
			if _, ok := held[image]; !ok {
				unresolved = append(unresolved, image)
			}
		}
		if len(node.Status.Images) > 0 && len(node.Status.Images) < nodeImageReportLimit {
			// The node holds few images, so its list reports every one of
			// them and decides the result without a probe. An empty list
			// proves nothing, so such a node still gets a probe.
			missing := make(map[string]struct{}, len(unresolved))
			for _, image := range unresolved {
				missing[image] = struct{}{}
			}
			absent[node.Name] = missing
			progress.Info("Node %s: the image list reports %d images missing", node.Name, len(unresolved))
			continue
		}
		progress.Info("Node %s: probing %d images", node.Name, len(unresolved))
		probesByNode[node.Name] = unresolved
		for _, image := range unresolved {
			pending[pullTarget{node: node.Name, image: image}] = true
		}
	}
	if len(pending) == 0 {
		return buildNodeImages(detections, probes, present, absent, nil, nodes), nil
	}

	batch := utils.RandHexStr(16)
	observed := &pullResults{
		batch:   batch,
		label:   detectLabel,
		results: make(map[pullTarget]pullResult),
		changed: make(chan struct{}, 1),
	}
	// Subscribe before creating the probe Jobs so outcomes survive Pods leaving the cache.
	handler, err := pods.informer.AddEventHandler(cache.ResourceEventHandlerFuncs{
		AddFunc:    observed.observe,
		UpdateFunc: func(_, current any) { observed.observe(current) },
		DeleteFunc: observed.observe,
	})
	if err != nil {
		return nil, err
	}
	defer func() { _ = pods.informer.RemoveEventHandler(handler) }()
	if !cache.WaitForCacheSync(ctx.Done(), handler.HasSynced) {
		return nil, fmt.Errorf("sync image detection observer: %w", ctx.Err())
	}

	submitted := 0
	for _, node := range nodes {
		unresolved := probesByNode[node.Name]
		for i := 0; i < len(unresolved); i += detectionChunkSize {
			chunk := unresolved[i:min(i+detectionChunkSize, len(unresolved))]
			_, ret := CreateJob(ctx, CreateJobOptions{
				Name:                  "detect-" + utils.RandHexStr(20),
				Labels:                map[string]string{detectLabel: batch},
				Images:                chunk,
				PullPolicy:            string(corev1.PullNever),
				SelectedNode:          node.Name,
				ServiceAccountName:    runtimeServiceAccount(),
				ActiveDeadlineSeconds: detectionProbeDeadline,
			})
			if !ret.OK {
				// A failed probe leaves its images unverified instead of
				// answering for the whole node.
				log.Logger.Warningf("Failed to create the image detection probe: node=%s images=%v error=%v", node.Name, chunk, ret)
				progress.Warn("Node %s: the probe failed for %d images: %v", node.Name, len(chunk), ret)
				for _, image := range chunk {
					delete(pending, pullTarget{node: node.Name, image: image})
				}
				continue
			}
			progress.Info("Node %s: the probe runs for %d images", node.Name, len(chunk))
			submitted++
		}
	}
	if submitted == 0 {
		return nil, fmt.Errorf("failed to create any image detection probe")
	}

	results := observed.snapshot
	waitCtx, cancel := context.WithTimeout(ctx, detectionProbeTimeout)
	defer cancel()
	for len(pending) > 0 {
		answers := results()
		for target, answer := range answers {
			if !pending[target] {
				continue
			}
			delete(pending, target)
			switch {
			case answer.pulled:
				progress.Info("Node %s: %s is present", target.node, target.image)
			case answer.absent:
				progress.Info("Node %s: %s is absent", target.node, target.image)
			default:
				progress.Warn("Node %s: %s is unverified (%s)", target.node, target.image, answer.reason)
			}
		}
		if len(pending) == 0 {
			break
		}
		select {
		case <-waitCtx.Done():
			// The probes that never answered stay unverified. The run still
			// reports them instead of waiting for the whole task timeout.
			log.Logger.Warningf("Image detection gave up on %d unanswered probes: %s", len(pending), waitCtx.Err())
			progress.Warn("Gave up on %d probes that never answered", len(pending))
			pending = nil
		case <-observed.changed:
		}
	}
	detections = buildNodeImages(detections, probes, present, absent, results(), nodes)
	for _, detection := range detections {
		progress.Info("Node %s: %d present, %d absent, %d unverified", detection.Node, len(detection.Present), len(detection.Absent), len(detection.Unverified))
	}
	return detections, nil
}

// buildNodeImages merges the three sources into one result per node.
func buildNodeImages(detections []NodeImages, probes []string, present map[string]map[string]struct{}, absent map[string]map[string]struct{}, answers map[pullTarget]pullResult, nodes []*corev1.Node) []NodeImages {
	reported := nodeDigests(nodes)
	for i := range detections {
		node := detections[i].Node
		digests := make(map[string]string, len(reported[node]))
		maps.Copy(digests, reported[node])
		for _, image := range probes {
			if result, ok := answers[pullTarget{node: node, image: image}]; ok && result.digest != "" {
				digests[image] = result.digest
			}
		}
		if len(digests) > 0 {
			detections[i].Digests = digests
		}
	}
	for i := range detections {
		node := detections[i].Node
		for _, image := range probes {
			if _, ok := present[node][image]; ok {
				detections[i].Present = append(detections[i].Present, image)
				continue
			}
			if _, ok := absent[node][image]; ok {
				detections[i].Absent = append(detections[i].Absent, image)
				continue
			}
			result, ok := answers[pullTarget{node: node, image: image}]
			switch {
			case ok && result.pulled:
				detections[i].Present = append(detections[i].Present, image)
			case ok && result.absent:
				detections[i].Absent = append(detections[i].Absent, image)
			default:
				detections[i].Unverified = append(detections[i].Unverified, image)
			}
		}
	}
	return detections
}

// nodeDigests 返回节点报告的镜像摘要。
// kubelet 只报告最大的若干个镜像, 其余镜像的摘要由探测补齐。
func nodeDigests(nodes []*corev1.Node) map[string]map[string]string {
	digests := make(map[string]map[string]string, len(nodes))
	for _, node := range nodes {
		images := make(map[string]string)
		for _, entry := range node.Status.Images {
			digest := ""
			tags := make([]string, 0, len(entry.Names))
			for _, name := range entry.Names {
				if index := strings.LastIndex(name, "@"); index > 0 {
					digest = name[index+1:]
					continue
				}
				if imageHasTag(name) {
					tags = append(tags, name)
				}
			}
			if digest == "" {
				continue
			}
			for _, tag := range tags {
				images[NormalizeImage(tag)] = digest
			}
		}
		if len(images) > 0 {
			digests[node.Name] = images
		}
	}
	return digests
}

// imageHasTag 判断镜像名是否带 tag, 端口号不算 tag。
func imageHasTag(name string) bool {
	return strings.LastIndex(name, ":") > strings.LastIndex(name, "/")
}

// podImagesByNode collects the images the kubelet already resolved on every
// node. A container status carrying an image ID proves the node holds it,
// while a pending Pod proves nothing.
func podImagesByNode(pods *objectCache) map[string]map[string]struct{} {
	images := make(map[string]map[string]struct{})
	for _, obj := range pods.informer.GetStore().List() {
		pod, ok := obj.(*corev1.Pod)
		if !ok || pod.Spec.NodeName == "" {
			continue
		}
		node, ok := images[pod.Spec.NodeName]
		if !ok {
			node = make(map[string]struct{})
			images[pod.Spec.NodeName] = node
		}
		for _, status := range pod.Status.ContainerStatuses {
			if status.ImageID == "" {
				continue
			}
			if image := containerImage(pod.Spec.Containers, status.Name); image != "" {
				node[NormalizeImage(image)] = struct{}{}
			}
		}
		for _, status := range pod.Status.InitContainerStatuses {
			if status.ImageID == "" {
				continue
			}
			if image := containerImage(pod.Spec.InitContainers, status.Name); image != "" {
				node[NormalizeImage(image)] = struct{}{}
			}
		}
	}
	return images
}

func containerImage(containers []corev1.Container, name string) string {
	for _, container := range containers {
		if container.Name == name {
			return container.Image
		}
	}
	return ""
}
