package k8s

import (
	"context"
	"errors"
	"slices"
	"sync"
	"time"

	"CBCTF/internal/log"
	"CBCTF/internal/model"
	"CBCTF/internal/redis"
	"CBCTF/internal/registry"
)

// imageDigestTTL keeps the digests a registry serves for an image.
const imageDigestTTL = 30 * time.Minute

// remoteImage is what the registry of an image serves.
type remoteImage struct {
	// digests holds the digests the registry serves for the tag.
	digests []string
	// unreachable marks a registry that did not answer at all. Such a
	// registry says nothing about the image it would serve.
	unreachable bool
}

// ImageStates returns the state of every image on every node. The state
// covers the presence of the image and how the digest the node holds it by
// compares to the digest the registry serves.
func ImageStates(ctx context.Context, detections []NodeImages, images []string, progress *RunProgress) []model.NodeImageDetection {
	return imageStates(detections, images, remoteDigests(ctx, images, progress))
}

// imageStates maps the detection and the digests of the registries onto the
// state of every image.
func imageStates(detections []NodeImages, images []string, remote map[string]remoteImage) []model.NodeImageDetection {
	states := make([]model.NodeImageDetection, 0, len(detections))
	for _, detection := range detections {
		nodeStates := make(map[string]string, len(images))
		for _, image := range images {
			nodeStates[image] = detection.state(image, remote[image])
		}
		states = append(states, model.NodeImageDetection{
			Node:    detection.Node,
			States:  nodeStates,
			Digests: detection.Digests,
		})
	}
	return states
}

// state returns the state of one image on the node.
func (n NodeImages) state(image string, remote remoteImage) string {
	switch {
	case slices.Contains(n.Absent, image):
		return model.ImageStateMissing
	case slices.Contains(n.Unverified, image):
		return model.ImageStateUnverified
	case !slices.Contains(n.Present, image):
		return model.ImageStateUnverified
	}
	digest := n.Digests[image]
	switch {
	case remote.unreachable:
		return model.ImageStateUnreachable
	case digest == "" || len(remote.digests) == 0:
		return model.ImageStatePresent
	case slices.Contains(remote.digests, digest):
		return model.ImageStateLatest
	default:
		return model.ImageStateOutdated
	}
}

// remoteDigests resolves the digests the registries serve for the images.
func remoteDigests(ctx context.Context, images []string, progress *RunProgress) map[string]remoteImage {
	digests := make(map[string]remoteImage, len(images))
	auth, err := RegistryAuth(ctx)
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
			}
			lock.Lock()
			defer lock.Unlock()
			digests[image] = resolved
		}(image)
	}
	wait.Wait()
	progress.Info("Compared the digests of %d images", len(images))
	return digests
}

// remoteImageDigests returns the digests the registry of an image serves,
// cached for a while. A registry that did not answer is not cached, so the
// next detection asks it again.
func remoteImageDigests(ctx context.Context, image string, auth map[string]registry.Credentials) (remoteImage, error) {
	cached, found, err := redis.LoadImageDigests(ctx, image)
	if err == nil && found {
		return remoteImage{digests: cached}, nil
	}
	host, err := registry.Host(image)
	if err != nil {
		return remoteImage{}, err
	}
	digests, err := registry.Digests(ctx, image, auth[host])
	if err != nil {
		return remoteImage{unreachable: errors.Is(err, registry.ErrUnreachable)}, err
	}
	if err := redis.SaveImageDigests(ctx, image, digests, imageDigestTTL); err != nil {
		log.Logger.Warningf("Failed to cache the remote digest of %s: %v", image, err)
	}
	return remoteImage{digests: digests}, nil
}
