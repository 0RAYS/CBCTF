package k8s

import (
	"maps"
	"strings"
	"sync"

	corev1 "k8s.io/api/core/v1"
	"k8s.io/client-go/tools/cache"
)

const prepullLabel = "cbctf.io/prepull"

type pullTarget struct {
	node  string
	image string
}

// pullResult 记录一次拉取观测的结果。
// absent marks an image the node does not hold, which only
// imagePullPolicy: Never can prove.
// digest marks the digest the node holds the image by.
type pullResult struct {
	pulled bool
	absent bool
	digest string
	reason string
}

// imageDigest 返回镜像 ID 里的摘要, 例如 docker-pullable://ghcr.io/x@sha256:abc。
func imageDigest(imageID string) string {
	if index := strings.LastIndex(imageID, "@"); index >= 0 {
		return imageID[index+1:]
	}
	return ""
}

// pullResults keeps observed outcomes until the task consumes them, even if
// their Pods have already disappeared from the informer store.
type pullResults struct {
	batch   string
	label   string
	mu      sync.Mutex
	results map[pullTarget]pullResult
	changed chan struct{}
}

func (p *pullResults) observe(obj any) {
	if deleted, ok := obj.(cache.DeletedFinalStateUnknown); ok {
		obj = deleted.Obj
	}
	pod, ok := obj.(*corev1.Pod)
	if !ok || pod == nil || pod.Labels[p.label] != p.batch || pod.Spec.NodeName == "" {
		return
	}

	p.mu.Lock()
	defer p.mu.Unlock()
	for _, status := range pod.Status.ContainerStatuses {
		result := pullResult{pulled: status.ImageID != "", digest: imageDigest(status.ImageID)}
		if !result.pulled {
			waiting := status.State.Waiting
			if waiting == nil {
				continue
			}
			switch waiting.Reason {
			case "ErrImageNeverPull":
				result.absent = true
				result.reason = waiting.Reason
			case "ErrImagePull", "ImagePullBackOff", "InvalidImageName":
				result.reason = waiting.Reason
			default:
				continue
			}
		}
		for _, container := range pod.Spec.Containers {
			if container.Name != status.Name {
				continue
			}
			target := pullTarget{node: pod.Spec.NodeName, image: container.Image}
			// A later transient status must not undo proof of a successful pull
			// or of an image the node does not hold.
			if !p.results[target].pulled && !p.results[target].absent {
				p.results[target] = result
			}
			select {
			case p.changed <- struct{}{}:
			default:
			}
			break
		}
	}
}

func (p *pullResults) snapshot() map[pullTarget]pullResult {
	p.mu.Lock()
	defer p.mu.Unlock()
	return maps.Clone(p.results)
}
