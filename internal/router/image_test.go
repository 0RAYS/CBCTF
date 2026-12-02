package router

import (
	"reflect"
	"testing"
	"time"

	"github.com/gin-gonic/gin"

	"CBCTF/internal/model"
)

func TestNodeImagesReportTheLastDetectionPerNode(t *testing.T) {
	detection := &model.ImageDetection{
		DetectedAt: time.Now(),
		Nodes: []model.NodeImageDetection{
			{Node: "worker-b", States: map[string]string{"unrelated:v1": model.ImageStateLatest}},
			{Node: "worker-a", States: map[string]string{
				"nginx:latest":  model.ImageStateLatest,
				"unrelated:v1":  model.ImageStateOutdated,
				"app:v1":        model.ImageStatePresent,
				"db:v1":         model.ImageStateMissing,
			}},
		},
	}
	targets := []string{"app:v1", "nginx:latest", "db:v1"}
	want := []gin.H{
		{"node": "worker-a", "states": map[string]string{
			"app:v1":       model.ImageStatePresent,
			"nginx:latest": model.ImageStateLatest,
			"db:v1":        model.ImageStateMissing,
		}},
		{"node": "worker-b", "states": map[string]string{}},
	}
	if got := formatNodeImages([]string{"worker-a", "worker-b"}, detection, targets); !reflect.DeepEqual(got, want) {
		t.Fatalf("node inventory = %v, want %v", got, want)
	}
}

// Without a detection the platform must not claim that an image is missing.
func TestNodeImagesWithoutDetectionReportNothing(t *testing.T) {
	targets := []string{"app:v1"}
	want := []gin.H{{"node": "worker-a", "states": map[string]string{}}}
	if got := formatNodeImages([]string{"worker-a"}, nil, targets); !reflect.DeepEqual(got, want) {
		t.Fatalf("node inventory = %v, want %v", got, want)
	}
}

// A node that joined after the detection stays listed, without an answer.
func TestNodeImagesKeepNodesWithoutADetection(t *testing.T) {
	detection := &model.ImageDetection{
		DetectedAt: time.Now(),
		Nodes:      []model.NodeImageDetection{{Node: "worker-a", States: map[string]string{"app:v1": model.ImageStateLatest}}},
	}
	want := []gin.H{
		{"node": "worker-a", "states": map[string]string{"app:v1": model.ImageStateLatest}},
		{"node": "worker-b", "states": map[string]string{}},
	}
	if got := formatNodeImages([]string{"worker-a", "worker-b"}, detection, []string{"app:v1"}); !reflect.DeepEqual(got, want) {
		t.Fatalf("node inventory = %v, want %v", got, want)
	}
}
