package model

import (
	"fmt"
	"time"
)

// ImageScopeGlobal The scopes of the image operations. The system-wide scope belongs to the
// global image management, every contest scope belongs to one contest, so the
// pages show their own logs.
const (
	ImageScopeGlobal = "global"
)

// The operations of the image management that report their progress.
const (
	ImageOperationDetect = "detect"
	ImageOperationWarmup = "warmup"
)

// The sources of an image operation.
const (
	ImageSourceManual    = "manual"
	ImageSourceScheduled = "scheduled"
)

// The levels of an image log entry.
const (
	ImageLogLevelInfo  = "info"
	ImageLogLevelWarn  = "warn"
	ImageLogLevelError = "error"
)

// ImageContestScope returns the scope of one contest.
func ImageContestScope(contestID uint) string {
	return fmt.Sprintf("contest:%d", contestID)
}

// ImageLogEntry is one progress line of an image operation.
type ImageLogEntry struct {
	Time    time.Time `json:"time"`
	Level   string    `json:"level"`
	Message string    `json:"message"`
}

// ImageLogs holds the latest log of every image operation of one scope.
type ImageLogs struct {
	Detect *ImageRunLog `json:"detect,omitempty"`
	Warmup *ImageRunLog `json:"warmup,omitempty"`
}

// ImageRunLog is the log of the latest operation of one scope.
type ImageRunLog struct {
	ID        string          `json:"id"`
	Scope     string          `json:"scope"`
	Operation string          `json:"operation"`
	Source    string          `json:"source"`
	StartedAt time.Time       `json:"started_at"`
	Running   bool            `json:"running"`
	Entries   []ImageLogEntry `json:"entries"`
}

// NodeImageDetection is what one detection run found on one node.
// Present holds the images the node holds.
// Absent holds the images the node does not hold.
// Unverified holds the images the probe did not answer for.
// Digests holds the digest the node holds an image by.
type NodeImageDetection struct {
	Node       string            `json:"node"`
	Present    []string          `json:"present"`
	Absent     []string          `json:"absent"`
	Unverified []string          `json:"unverified"`
	Digests    map[string]string `json:"digests,omitempty"`
}

// ImageDetection is the detection result of the common cache. Every run
// merges into it, so the system-wide view and the contest views read the same
// results.
type ImageDetection struct {
	DetectedAt time.Time            `json:"detected_at"`
	Nodes      []NodeImageDetection `json:"nodes"`
	// Freshness maps a node to the state of every image it holds: whether the
	// registry still serves the digest the node has.
	Freshness map[string]map[string]string `json:"freshness,omitempty"`
}
