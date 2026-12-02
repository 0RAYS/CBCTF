package model

import (
	"fmt"
	"time"
)

// ImageScopeGlobal The scopes of the image operations. The system-wide scope belongs to the
// global image management, every contest scope belongs to one contest, so the
// pages show their own logs.
const (
	ImageScopeGlobal = "images:global"
)

// The operations of the image management that report their progress.
const (
	ImageOperationDetect = "detect"
	ImageOperationWarmup = "warmup"
)

// ImageContestScope returns the scope of one contest.
func ImageContestScope(contestID uint) string {
	return fmt.Sprintf("images:contest:%d", contestID)
}

// ImageLogs holds the latest log of every image operation of one scope.
type ImageLogs struct {
	Detect *RunLog `json:"detect,omitempty"`
	Warmup *RunLog `json:"warmup,omitempty"`
}

// The state of an image on a node. The state covers the presence of the
// image and how the digest the node holds it by compares to the digest the
// registry serves.
const (
	// ImageStateLatest marks an image the node holds and the registry still
	// serves by the same digest.
	ImageStateLatest = "latest"
	// ImageStateOutdated marks an image the node holds by a digest the
	// registry no longer serves.
	ImageStateOutdated = "outdated"
	// ImageStatePresent marks an image the node holds while its digest stays
	// unknown, so it cannot be compared with the registry.
	ImageStatePresent = "present"
	// ImageStateUnreachable marks an image the node holds while the registry
	// does not answer, so it cannot be compared with the registry.
	ImageStateUnreachable = "unreachable"
	// ImageStateMissing marks an image the node does not hold.
	ImageStateMissing = "missing"
	// ImageStateUnverified marks an image the probe did not answer for, so
	// the node is not known to hold it.
	ImageStateUnverified = "unverified"
)

// NodeImageDetection is the state of every image one detection run covered on
// one node. Digests holds the digest the node holds an image by.
type NodeImageDetection struct {
	Node    string            `json:"node"`
	States  map[string]string `json:"states"`
	Digests map[string]string `json:"digests,omitempty"`
}

// ImageDetection is the detection result of the common cache. Every run
// merges into it, so the system-wide view and the contest views read the same
// results.
type ImageDetection struct {
	DetectedAt time.Time            `json:"detected_at"`
	Nodes      []NodeImageDetection `json:"nodes"`
}
