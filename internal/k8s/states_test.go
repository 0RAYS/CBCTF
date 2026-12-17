package k8s

import (
	"testing"

	"CBCTF/internal/model"
)

// The state of an image covers its presence and how its digest compares to
// the digest the registry serves.
func TestImageStatesCoverPresenceAndFreshness(t *testing.T) {
	detections := []NodeImages{{
		Node:       "worker-a",
		Present:    []string{"app:v1", "old:v1", "nodigest:v1"},
		Absent:     []string{"db:v1"},
		Unverified: []string{"probe:v1"},
		Digests: map[string]string{
			"app:v1":      "sha256:current",
			"old:v1":      "sha256:previous",
			"nodigest:v1": "",
		},
	}}
	remote := map[string]remoteImage{
		"app:v1":      {digests: []string{"sha256:current"}},
		"old:v1":      {digests: []string{"sha256:current"}},
		"nodigest:v1": {digests: []string{"sha256:current"}},
		"db:v1":       {digests: []string{"sha256:current"}},
		"probe:v1":    {digests: []string{"sha256:current"}},
	}
	images := []string{"app:v1", "old:v1", "nodigest:v1", "db:v1", "probe:v1", "unknown:v1"}
	states := imageStates(detections, images, remote)
	if len(states) != 1 {
		t.Fatalf("states = %+v, want one node", states)
	}
	want := map[string]string{
		"app:v1":      model.ImageStateLatest,
		"old:v1":      model.ImageStateOutdated,
		"nodigest:v1": model.ImageStatePresent,
		"db:v1":       model.ImageStateMissing,
		"probe:v1":    model.ImageStateUnverified,
		"unknown:v1":  model.ImageStateUnverified,
	}
	for image, state := range want {
		if states[0].States[image] != state {
			t.Fatalf("state of %s = %s, want %s", image, states[0].States[image], state)
		}
	}
}

// A registry that does not answer leaves the image present, but the state
// says that the comparison was impossible.
func TestImageStatesMarkAnUnreachableRegistry(t *testing.T) {
	detections := []NodeImages{{
		Node:    "worker-a",
		Present: []string{"app:v1"},
		Digests: map[string]string{"app:v1": "sha256:current"},
	}}
	remote := map[string]remoteImage{"app:v1": {unreachable: true}}
	states := imageStates(detections, []string{"app:v1"}, remote)
	if states[0].States["app:v1"] != model.ImageStateUnreachable {
		t.Fatalf("state = %s, want %s", states[0].States["app:v1"], model.ImageStateUnreachable)
	}
}

// A registry that answers without a digest leaves the image present, because
// there is nothing to compare the digest of the node with.
func TestImageStatesMarkARegistryWithoutDigests(t *testing.T) {
	detections := []NodeImages{{
		Node:    "worker-a",
		Present: []string{"app:v1"},
		Digests: map[string]string{"app:v1": "sha256:current"},
	}}
	remote := map[string]remoteImage{"app:v1": {digests: []string{}}}
	states := imageStates(detections, []string{"app:v1"}, remote)
	if states[0].States["app:v1"] != model.ImageStatePresent {
		t.Fatalf("state = %s, want %s", states[0].States["app:v1"], model.ImageStatePresent)
	}
}
