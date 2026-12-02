package redis

import (
	"context"
	"encoding/json"
	"reflect"
	"sync"
	"testing"
	"time"

	"github.com/redis/go-redis/v9"

	"CBCTF/internal/model"
)

func TestMergeImageDetectionKeepsTheImagesTheRunDidNotProbe(t *testing.T) {
	cached := &model.ImageDetection{
		DetectedAt: time.Now(),
		Nodes: []model.NodeImageDetection{
			{Node: "worker-a", States: map[string]string{"app:v1": model.ImageStateLatest, "db:v1": model.ImageStateMissing}},
		},
	}
	run := model.ImageDetection{
		DetectedAt: time.Now().Add(time.Minute),
		Nodes: []model.NodeImageDetection{
			{Node: "worker-a", States: map[string]string{"web:v1": model.ImageStateLatest, "db:v1": model.ImageStateMissing}},
		},
	}
	merged := mergeImageDetection(cached, run)
	want := []model.NodeImageDetection{
		{Node: "worker-a", States: map[string]string{
			"app:v1": model.ImageStateLatest,
			"db:v1":  model.ImageStateMissing,
			"web:v1": model.ImageStateLatest,
		}},
	}
	if !reflect.DeepEqual(merged.Nodes, want) {
		t.Fatalf("merged nodes = %+v, want %+v", merged.Nodes, want)
	}
	if !merged.DetectedAt.Equal(run.DetectedAt) {
		t.Fatalf("detected at = %v, want %v", merged.DetectedAt, run.DetectedAt)
	}
}

// A probe that never answered proves nothing, so the known state stays.
func TestMergeImageDetectionKeepsAKnownStateOverAnUnverifiedOne(t *testing.T) {
	cached := &model.ImageDetection{
		Nodes: []model.NodeImageDetection{{Node: "worker-a", States: map[string]string{"app:v1": model.ImageStateLatest}}},
	}
	run := model.ImageDetection{
		Nodes: []model.NodeImageDetection{{Node: "worker-a", States: map[string]string{"app:v1": model.ImageStateUnverified}}},
	}
	merged := mergeImageDetection(cached, run)
	want := []model.NodeImageDetection{{Node: "worker-a", States: map[string]string{"app:v1": model.ImageStateLatest}}}
	if !reflect.DeepEqual(merged.Nodes, want) {
		t.Fatalf("merged nodes = %+v, want %+v", merged.Nodes, want)
	}
}

// The run reports the nodes it probed, so a node it did not see is gone.
func TestMergeImageDetectionDropsTheNodesTheRunDidNotSee(t *testing.T) {
	cached := &model.ImageDetection{
		Nodes: []model.NodeImageDetection{
			{Node: "worker-a", States: map[string]string{"app:v1": model.ImageStateLatest}},
			{Node: "worker-b", States: map[string]string{"app:v1": model.ImageStateLatest}},
		},
	}
	run := model.ImageDetection{
		Nodes: []model.NodeImageDetection{{Node: "worker-a", States: map[string]string{"app:v1": model.ImageStateLatest}}},
	}
	merged := mergeImageDetection(cached, run)
	want := []model.NodeImageDetection{{Node: "worker-a", States: map[string]string{"app:v1": model.ImageStateLatest}}}
	if !reflect.DeepEqual(merged.Nodes, want) {
		t.Fatalf("merged nodes = %+v, want %+v", merged.Nodes, want)
	}
}

// The scopes and the operations keep their own logs, so the pages never show
// the lines of another one.
func TestImageLogKeysKeepTheScopesApart(t *testing.T) {
	global := runLogKey(model.ImageScopeGlobal, model.ImageOperationDetect)
	contest := runLogKey(model.ImageContestScope(7), model.ImageOperationDetect)
	warmup := runLogKey(model.ImageScopeGlobal, model.ImageOperationWarmup)
	if global == contest {
		t.Fatalf("the contest scope shares the log of the global scope: %s", global)
	}
	if global == warmup {
		t.Fatalf("the detection and the warmup share a log: %s", global)
	}
}

// detectionCacheFake serves the detection cache from memory. It aborts the
// transactions it is told to, the way a concurrent writer aborts a watched one.
type detectionCacheFake struct {
	mu      sync.Mutex
	value   string
	pending string
	aborts  int
	writes  int
}

// abortNext makes the next transactions fail the way a concurrent writer does
// and leaves the value of that writer in the cache.
func (f *detectionCacheFake) abortNext(count int, value string) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.aborts = count
	f.pending = value
}

func (f *detectionCacheFake) stored() string {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.value
}

func (f *detectionCacheFake) DialHook(next redis.DialHook) redis.DialHook { return next }

func (f *detectionCacheFake) ProcessHook(next redis.ProcessHook) redis.ProcessHook {
	return func(ctx context.Context, cmd redis.Cmder) error {
		switch cmd.Name() {
		case "watch", "unwatch":
			cmd.(*redis.StatusCmd).SetVal("OK")
		case "get":
			f.mu.Lock()
			value := f.value
			f.mu.Unlock()
			if value == "" {
				return redis.Nil
			}
			cmd.(*redis.StringCmd).SetVal(value)
		}
		return nil
	}
}

func (f *detectionCacheFake) ProcessPipelineHook(next redis.ProcessPipelineHook) redis.ProcessPipelineHook {
	return func(ctx context.Context, cmds []redis.Cmder) error {
		value := ""
		for _, cmd := range cmds {
			if cmd.Name() != "set" {
				continue
			}
			args := cmd.Args()
			if len(args) > 2 {
				if raw, ok := args[2].([]byte); ok {
					value = string(raw)
				}
			}
		}
		f.mu.Lock()
		defer f.mu.Unlock()
		if f.aborts > 0 {
			f.aborts--
			// Another writer changed the cache between the read and the write.
			f.value = f.pending
			return redis.TxFailedErr
		}
		f.value = value
		f.writes++
		return nil
	}
}

func newDetectionCacheFake(t *testing.T) *detectionCacheFake {
	t.Helper()
	previous := RDB
	fake := &detectionCacheFake{}
	RDB = redis.NewClient(&redis.Options{})
	RDB.AddHook(fake)
	t.Cleanup(func() { _ = RDB.Close(); RDB = previous })
	return fake
}

// A run that reaches the cache while another run writes it merges into the
// result of that run instead of overwriting it.
func TestSaveImageDetectionMergesIntoTheResultOfAConcurrentRun(t *testing.T) {
	fake := newDetectionCacheFake(t)
	concurrent := model.ImageDetection{
		DetectedAt: time.Now(),
		Nodes:      []model.NodeImageDetection{{Node: "worker-a", States: map[string]string{"app:v1": model.ImageStateLatest}}},
	}
	concurrentData, err := json.Marshal(concurrent)
	if err != nil {
		t.Fatal(err)
	}
	fake.abortNext(1, string(concurrentData))

	run := model.ImageDetection{
		DetectedAt: time.Now().Add(time.Minute),
		Nodes:      []model.NodeImageDetection{{Node: "worker-a", States: map[string]string{"web:v1": model.ImageStateLatest}}},
	}
	if err := SaveImageDetection(context.Background(), run); err != nil {
		t.Fatal(err)
	}

	var stored model.ImageDetection
	if err := json.Unmarshal([]byte(fake.stored()), &stored); err != nil {
		t.Fatal(err)
	}
	want := []model.NodeImageDetection{{Node: "worker-a", States: map[string]string{
		"app:v1": model.ImageStateLatest,
		"web:v1": model.ImageStateLatest,
	}}}
	if !reflect.DeepEqual(stored.Nodes, want) {
		t.Fatalf("stored nodes = %+v, want %+v", stored.Nodes, want)
	}
}

// Without a concurrent writer the run reaches the cache in one write.
func TestSaveImageDetectionStoresTheRun(t *testing.T) {
	fake := newDetectionCacheFake(t)
	run := model.ImageDetection{
		DetectedAt: time.Now(),
		Nodes:      []model.NodeImageDetection{{Node: "worker-a", States: map[string]string{"web:v1": model.ImageStateLatest}}},
	}
	if err := SaveImageDetection(context.Background(), run); err != nil {
		t.Fatal(err)
	}
	var stored model.ImageDetection
	if err := json.Unmarshal([]byte(fake.stored()), &stored); err != nil {
		t.Fatal(err)
	}
	want := []model.NodeImageDetection{{Node: "worker-a", States: map[string]string{"web:v1": model.ImageStateLatest}}}
	if !reflect.DeepEqual(stored.Nodes, want) {
		t.Fatalf("stored nodes = %+v, want %+v", stored.Nodes, want)
	}
}
