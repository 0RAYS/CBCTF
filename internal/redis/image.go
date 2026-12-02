package redis

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"maps"
	"time"

	"github.com/redis/go-redis/v9"

	"CBCTF/internal/model"
)

// imageDetectionTTL keeps the detection results of the common cache for a day.
const imageDetectionTTL = 24 * time.Hour

// imageDetectionKey addresses the common detection cache. Every detection run
// merges into it, so the system-wide view and the contest views read the same
// results.
const imageDetectionKey = "images:detect:common"

// imageDetectionMergeAttempts bounds the retries of a merge that lost the race
// against another detection run.
const imageDetectionMergeAttempts = 5

// SaveImageDetection merges one detection run into the common cache. A run
// only covers the images it probed, so the state of the other images stays.
// The merge runs in a watched transaction, so two runs that reach the cache at
// the same time merge into the result of each other instead of overwriting it.
func SaveImageDetection(ctx context.Context, detection model.ImageDetection) error {
	for attempt := 0; attempt < imageDetectionMergeAttempts; attempt++ {
		err := RDB.Watch(ctx, func(tx *redis.Tx) error {
			existing, err := loadImageDetection(ctx, tx)
			if err != nil {
				return err
			}
			data, err := json.Marshal(mergeImageDetection(existing, detection))
			if err != nil {
				return err
			}
			_, err = tx.TxPipelined(ctx, func(pipe redis.Pipeliner) error {
				pipe.Set(ctx, imageDetectionKey, data, imageDetectionTTL)
				return nil
			})
			return err
		}, imageDetectionKey)
		if !errors.Is(err, redis.TxFailedErr) {
			return err
		}
	}
	return fmt.Errorf("the detection cache changed during every merge attempt: %w", redis.TxFailedErr)
}

// LoadImageDetection returns the common detection result, if any.
func LoadImageDetection(ctx context.Context) (*model.ImageDetection, error) {
	return loadImageDetection(ctx, RDB)
}

// detectionReader reads the detection cache.
type detectionReader interface {
	Get(ctx context.Context, key string) *redis.StringCmd
}

func loadImageDetection(ctx context.Context, reader detectionReader) (*model.ImageDetection, error) {
	data, err := reader.Get(ctx, imageDetectionKey).Bytes()
	if errors.Is(err, redis.Nil) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	var detection model.ImageDetection
	if err := json.Unmarshal(data, &detection); err != nil {
		return nil, err
	}
	return &detection, nil
}

// mergeImageDetection combines the cached results with one detection run. The
// run answers for the nodes it probed, so the nodes it did not see are gone.
func mergeImageDetection(cached *model.ImageDetection, detection model.ImageDetection) model.ImageDetection {
	cachedNodes := make(map[string]model.NodeImageDetection)
	if cached != nil {
		for _, node := range cached.Nodes {
			cachedNodes[node.Node] = node
		}
	}
	merged := model.ImageDetection{
		DetectedAt: detection.DetectedAt,
		Nodes:      make([]model.NodeImageDetection, 0, len(detection.Nodes)),
	}
	for _, node := range detection.Nodes {
		merged.Nodes = append(merged.Nodes, mergeNodeDetection(cachedNodes[node.Node], node))
	}
	return merged
}

// mergeNodeDetection keeps the state of the images the run did not probe. A
// run that could not answer for an image leaves the known state alone.
func mergeNodeDetection(cached model.NodeImageDetection, node model.NodeImageDetection) model.NodeImageDetection {
	states := make(map[string]string, len(cached.States)+len(node.States))
	maps.Copy(states, cached.States)
	for image, state := range node.States {
		// A probe that never answered proves nothing, so a known state stays.
		if state == model.ImageStateUnverified {
			if known, ok := states[image]; ok && known != model.ImageStateUnverified {
				continue
			}
		}
		states[image] = state
	}
	digests := make(map[string]string, len(cached.Digests)+len(node.Digests))
	maps.Copy(digests, cached.Digests)
	maps.Copy(digests, node.Digests)
	merged := model.NodeImageDetection{Node: node.Node, States: states}
	if len(digests) > 0 {
		merged.Digests = digests
	}
	return merged
}

// imageDigestKeyTmpl addresses the digests of one image in its registry.
const imageDigestKeyTmpl = "images:remote:%s"

// LoadImageDigests returns the digests the registry served for an image. The
// second return value tells whether the cache knows the image at all.
func LoadImageDigests(ctx context.Context, image string) ([]string, bool, error) {
	data, err := RDB.Get(ctx, fmt.Sprintf(imageDigestKeyTmpl, image)).Bytes()
	if errors.Is(err, redis.Nil) {
		return nil, false, nil
	}
	if err != nil {
		return nil, false, err
	}
	var digests []string
	if err := json.Unmarshal(data, &digests); err != nil {
		return nil, false, err
	}
	return digests, true, nil
}

// SaveImageDigests stores the digests the registry serves for an image.
func SaveImageDigests(ctx context.Context, image string, digests []string, ttl time.Duration) error {
	data, err := json.Marshal(digests)
	if err != nil {
		return err
	}
	return RDB.Set(ctx, fmt.Sprintf(imageDigestKeyTmpl, image), data, ttl).Err()
}
