package redis

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"time"

	"github.com/redis/go-redis/v9"

	"CBCTF/internal/model"
	"CBCTF/internal/utils"
)

// imageDetectionTTL keeps the detection results of the common cache for a day.
const imageDetectionTTL = 24 * time.Hour

// imageDetectionKey addresses the common detection cache. Every detection run
// merges into it, so the system-wide view and the contest views read the same
// results.
const imageDetectionKey = "images:detect:common"

const (
	imageStatePresent    = "present"
	imageStateAbsent     = "absent"
	imageStateUnverified = "unverified"
)

// SaveImageDetection merges one detection run into the common cache. A run
// only covers the images it probed, so the state of the other images stays.
func SaveImageDetection(ctx context.Context, detection model.ImageDetection) error {
	existing, err := LoadImageDetection(ctx)
	if err != nil {
		return err
	}
	data, err := json.Marshal(mergeImageDetection(existing, detection))
	if err != nil {
		return err
	}
	return RDB.Set(ctx, imageDetectionKey, data, imageDetectionTTL).Err()
}

// LoadImageDetection returns the common detection result, if any.
func LoadImageDetection(ctx context.Context) (*model.ImageDetection, error) {
	data, err := RDB.Get(ctx, imageDetectionKey).Bytes()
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
	cachedFreshness := make(map[string]map[string]string)
	if cached != nil {
		for _, node := range cached.Nodes {
			cachedNodes[node.Node] = node
		}
		for node, states := range cached.Freshness {
			cachedFreshness[node] = states
		}
	}
	merged := model.ImageDetection{
		DetectedAt: detection.DetectedAt,
		Nodes:      make([]model.NodeImageDetection, 0, len(detection.Nodes)),
		Freshness:  make(map[string]map[string]string, len(cachedFreshness)),
	}
	for node, states := range cachedFreshness {
		merged.Freshness[node] = states
	}
	for _, node := range detection.Nodes {
		merged.Nodes = append(merged.Nodes, mergeNodeDetection(cachedNodes[node.Node], node))
		// The run answers for the node, so its freshness replaces the cached one.
		if states, ok := detection.Freshness[node.Node]; ok {
			merged.Freshness[node.Node] = states
		} else {
			delete(merged.Freshness, node.Node)
		}
	}
	return merged
}

// mergeNodeDetection keeps the state of the images the run did not probe. A
// run that could not answer for an image leaves the known state alone.
func mergeNodeDetection(cached model.NodeImageDetection, node model.NodeImageDetection) model.NodeImageDetection {
	states := nodeImageStates(cached)
	digests := make(map[string]string, len(cached.Digests)+len(node.Digests))
	for image, digest := range cached.Digests {
		digests[image] = digest
	}
	for image, digest := range node.Digests {
		digests[image] = digest
	}
	for image, state := range nodeImageStates(node) {
		// A probe that never answered proves nothing, so a known state stays.
		if state == imageStateUnverified {
			if known, ok := states[image]; ok && known != imageStateUnverified {
				continue
			}
		}
		states[image] = state
	}
	merged := model.NodeImageDetection{Node: node.Node}
	for image, state := range states {
		switch state {
		case imageStatePresent:
			merged.Present = append(merged.Present, image)
		case imageStateAbsent:
			merged.Absent = append(merged.Absent, image)
		default:
			merged.Unverified = append(merged.Unverified, image)
		}
	}
	slices.Sort(merged.Present)
	slices.Sort(merged.Absent)
	slices.Sort(merged.Unverified)
	if len(digests) > 0 {
		merged.Digests = digests
	}
	return merged
}

// imageDigestKeyTmpl addresses the digests of one image in its registry.
const imageDigestKeyTmpl = "images:remote:%s"

// LoadImageDigests returns the digests the registry served for an image. The
// second return value tells whether the cache knows the image at all, an empty
// list means the registry was unreachable when the cache was written.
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

// The image logs live for a day, like the detection results they describe.
const imageLogTTL = 24 * time.Hour

// imageLogEntryLimit caps the lines of one log, so a long run cannot fill the
// cache. The oldest lines fall off.
const imageLogEntryLimit = 1000

// imageLogStaleAfter ends the running state of a log whose task died without
// reporting the end of its work.
const imageLogStaleAfter = 15 * time.Minute

// imageLogKey addresses the log of one operation in one scope. Every operation
// of a scope replaces the log of the scope, so the pages show the latest run.
func imageLogKey(scope, operation string) string {
	return fmt.Sprintf("images:log:%s:%s", scope, operation)
}

// imageLogEntriesKey addresses the lines of one operation.
func imageLogEntriesKey(id string) string {
	return fmt.Sprintf("images:log:%s:entries", id)
}

// imageLogTasksKey addresses the tasks that are still working on one operation.
func imageLogTasksKey(id string) string {
	return fmt.Sprintf("images:log:%s:tasks", id)
}

// StartImageLog begins the log of a new operation in one scope and returns its
// id. The id addresses the lines of this operation, so a later operation does
// not mix its lines into it.
func StartImageLog(ctx context.Context, scope, operation, source string) (string, error) {
	id := utils.RandHexStr(16)
	now := time.Now().Format(time.RFC3339Nano)
	pipe := RDB.TxPipeline()
	pipe.HSet(ctx, imageLogKey(scope, operation), map[string]any{
		"id":         id,
		"scope":      scope,
		"operation":  operation,
		"source":     source,
		"started_at": now,
		"updated_at": now,
	})
	pipe.Expire(ctx, imageLogKey(scope, operation), imageLogTTL)
	pipe.Del(ctx, imageLogEntriesKey(id), imageLogTasksKey(id))
	if _, err := pipe.Exec(ctx); err != nil {
		return "", err
	}
	return id, nil
}

// AppendImageLogEntry adds one progress line to the log of one operation.
func AppendImageLogEntry(ctx context.Context, scope, operation, id string, entry model.ImageLogEntry) error {
	if id == "" {
		return nil
	}
	data, err := json.Marshal(entry)
	if err != nil {
		return err
	}
	entries := imageLogEntriesKey(id)
	pipe := RDB.TxPipeline()
	pipe.RPush(ctx, entries, data)
	pipe.LTrim(ctx, entries, -imageLogEntryLimit, -1)
	pipe.Expire(ctx, entries, imageLogTTL)
	// Only the log the scope points at may record the progress.
	current, err := RDB.HGet(ctx, imageLogKey(scope, operation), "id").Result()
	if err == nil && current == id {
		pipe.HSet(ctx, imageLogKey(scope, operation), "updated_at", entry.Time.Format(time.RFC3339Nano))
		pipe.Expire(ctx, imageLogKey(scope, operation), imageLogTTL)
	}
	_, err = pipe.Exec(ctx)
	return err
}

// TrackImageLogTask registers a task that works on one operation log.
func TrackImageLogTask(ctx context.Context, id, taskID string) error {
	if id == "" {
		return nil
	}
	pipe := RDB.TxPipeline()
	pipe.SAdd(ctx, imageLogTasksKey(id), taskID)
	pipe.Expire(ctx, imageLogTasksKey(id), imageLogTTL)
	_, err := pipe.Exec(ctx)
	return err
}

// FinishImageLogTask removes a task that ended its work on one operation log.
func FinishImageLogTask(ctx context.Context, id, taskID string) error {
	if id == "" {
		return nil
	}
	return RDB.SRem(ctx, imageLogTasksKey(id), taskID).Err()
}

// LoadImageLogID returns the id of the log of the latest operation of one
// scope, or an empty id when the scope has no log.
func LoadImageLogID(ctx context.Context, scope, operation string) (string, error) {
	id, err := RDB.HGet(ctx, imageLogKey(scope, operation), "id").Result()
	if errors.Is(err, redis.Nil) {
		return "", nil
	}
	return id, err
}

// LoadImageLog returns the log of the latest operation of one scope, if any.
func LoadImageLog(ctx context.Context, scope, operation string) (*model.ImageRunLog, error) {
	values, err := RDB.HGetAll(ctx, imageLogKey(scope, operation)).Result()
	if err != nil {
		return nil, err
	}
	if len(values) == 0 {
		return nil, nil
	}
	log := &model.ImageRunLog{
		ID:        values["id"],
		Scope:     values["scope"],
		Operation: values["operation"],
		Source:    values["source"],
	}
	log.StartedAt, _ = time.Parse(time.RFC3339Nano, values["started_at"])
	updatedAt, _ := time.Parse(time.RFC3339Nano, values["updated_at"])
	lines, err := RDB.LRange(ctx, imageLogEntriesKey(log.ID), 0, -1).Result()
	if err != nil {
		return nil, err
	}
	for _, line := range lines {
		var entry model.ImageLogEntry
		if err := json.Unmarshal([]byte(line), &entry); err != nil {
			continue
		}
		log.Entries = append(log.Entries, entry)
	}
	active, err := RDB.SCard(ctx, imageLogTasksKey(log.ID)).Result()
	if err != nil {
		return nil, err
	}
	log.Running = imageLogRunning(active, updatedAt, time.Now())
	return log, nil
}

// imageLogRunning tells whether the tasks of one log are still working on it.
// A log whose task died without reporting the end of its work stops running.
func imageLogRunning(active int64, updatedAt, now time.Time) bool {
	return active > 0 && now.Sub(updatedAt) < imageLogStaleAfter
}

// nodeImageStates maps every image of one node to its detected state.
func nodeImageStates(node model.NodeImageDetection) map[string]string {
	states := make(map[string]string, len(node.Present)+len(node.Absent)+len(node.Unverified))
	for _, image := range node.Present {
		states[image] = imageStatePresent
	}
	for _, image := range node.Absent {
		states[image] = imageStateAbsent
	}
	for _, image := range node.Unverified {
		states[image] = imageStateUnverified
	}
	return states
}
