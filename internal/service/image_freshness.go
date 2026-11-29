package service

import (
	"context"
	"fmt"
	"slices"
	"sync"
	"time"

	"CBCTF/internal/k8s"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
	"CBCTF/internal/redis"
	"CBCTF/internal/registry"
)

// 节点上的镜像与仓库当前提供的镜像之间的三种关系。
const (
	ImageFreshnessLatest   = "latest"
	ImageFreshnessOutdated = "outdated"
	ImageFreshnessUnknown  = "unknown"
)

// imageDigestTTL keeps the digests a registry serves for an image.
const imageDigestTTL = 30 * time.Minute

// imageDigestFailureTTL keeps a failed registry lookup short, so an
// unreachable registry does not slow down every page load.
const imageDigestFailureTTL = 5 * time.Minute

// ImageFreshness reports for every node and image whether the node holds the
// image the registry currently serves. A tag can point to a new image without
// the node noticing, so the tag alone does not prove the node is up to date.
func ImageFreshness(ctx context.Context, detection *model.ImageDetection, targetImages []string) map[string]map[string]string {
	freshness := map[string]map[string]string{}
	if detection == nil {
		return freshness
	}
	targets := make(map[string]struct{}, len(targetImages))
	for _, image := range targetImages {
		targets[image] = struct{}{}
	}
	remote := remoteDigests(ctx, targetImages)
	for _, node := range detection.Nodes {
		states := make(map[string]string)
		for _, image := range node.Present {
			if _, ok := targets[image]; !ok {
				continue
			}
			digests, known := remote[image]
			switch {
			case node.Digests[image] == "" || !known || len(digests) == 0:
				states[image] = ImageFreshnessUnknown
			case slices.Contains(digests, node.Digests[image]):
				states[image] = ImageFreshnessLatest
			default:
				states[image] = ImageFreshnessOutdated
			}
		}
		freshness[node.Node] = states
	}
	return freshness
}

// remoteDigests resolves the digests the registries serve for the images.
func remoteDigests(ctx context.Context, images []string) map[string][]string {
	digests := make(map[string][]string, len(images))
	auth, err := k8s.RegistryAuth(ctx)
	if err != nil {
		log.Logger.Warningf("Failed to read the image pull secret: %v", err)
	}
	var wait sync.WaitGroup
	var lock sync.Mutex
	for _, image := range images {
		wait.Add(1)
		go func(image string) {
			defer wait.Done()
			resolved, err := remoteImageDigests(ctx, image, auth)
			if err != nil {
				log.Logger.Warningf("Failed to resolve the remote digest of %s: %v", image, err)
				return
			}
			lock.Lock()
			defer lock.Unlock()
			digests[image] = resolved
		}(image)
	}
	wait.Wait()
	return digests
}

// remoteImageDigests returns the digests of an image, cached for a while.
func remoteImageDigests(ctx context.Context, image string, auth map[string]registry.Credentials) ([]string, error) {
	cached, found, err := redis.LoadImageDigests(ctx, image)
	if err == nil && found {
		if len(cached) == 0 {
			return nil, fmt.Errorf("the registry of %s was unreachable", image)
		}
		return cached, nil
	}
	host, err := registry.Host(image)
	if err != nil {
		return nil, err
	}
	digests, err := registry.Digests(ctx, image, auth[host])
	if err != nil {
		// 仓库不可达时短暂记住这次失败, 免得每次打开页面都等一次超时。
		if saveErr := redis.SaveImageDigests(ctx, image, nil, imageDigestFailureTTL); saveErr != nil {
			log.Logger.Warningf("Failed to cache the unreachable registry of %s: %v", image, saveErr)
		}
		return nil, err
	}
	if err := redis.SaveImageDigests(ctx, image, digests, imageDigestTTL); err != nil {
		log.Logger.Warningf("Failed to cache the remote digest of %s: %v", image, err)
	}
	return digests, nil
}
