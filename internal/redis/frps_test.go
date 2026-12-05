package redis

import (
	"context"
	"errors"
	"testing"

	"CBCTF/internal/log"

	"github.com/redis/go-redis/v9"
)

type frpsSnapshotHook struct {
	failStage     bool
	publishResult int64
	published     bool
	destructive   bool
}

func (*frpsSnapshotHook) DialHook(next redis.DialHook) redis.DialHook { return next }
func (h *frpsSnapshotHook) ProcessPipelineHook(_ redis.ProcessPipelineHook) redis.ProcessPipelineHook {
	return func(_ context.Context, cmds []redis.Cmder) error {
		for _, cmd := range cmds {
			if cmd.Name() == "del" {
				h.destructive = true
			}
		}
		if h.failStage {
			return errors.New("staging failed")
		}
		return nil
	}
}
func (h *frpsSnapshotHook) ProcessHook(_ redis.ProcessHook) redis.ProcessHook {
	return func(_ context.Context, cmd redis.Cmder) error {
		switch cmd.Name() {
		case "scan":
			cmd.(*redis.ScanCmd).SetVal([]string{"frps:host:tcp", "frps:stale:tcp"}, 0)
		case "eval":
			h.published = true
			cmd.(*redis.Cmd).SetVal(h.publishResult)
		case "del":
			h.destructive = true
		}
		return nil
	}
}

type frpsPortHook struct{}

func (*frpsPortHook) DialHook(next redis.DialHook) redis.DialHook { return next }
func (*frpsPortHook) ProcessPipelineHook(next redis.ProcessPipelineHook) redis.ProcessPipelineHook {
	return next
}
func (*frpsPortHook) ProcessHook(_ redis.ProcessHook) redis.ProcessHook {
	return func(ctx context.Context, cmd redis.Cmder) error {
		if err := ctx.Err(); err != nil {
			return err
		}
		if cmd.Name() == "eval" {
			cmd.(*redis.Cmd).SetVal([]any{int64(10000), int64(1)})
		}
		return nil
	}
}

func TestFrpsPortReservationFollowsTheCallerContext(t *testing.T) {
	log.Init()
	old := RDB
	client := redis.NewClient(&redis.Options{})
	RDB = client
	t.Cleanup(func() { RDB = old; _ = client.Close() })
	client.AddHook(&frpsPortHook{})
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if _, ret := LockFrpsPort(ctx, "host", []int32{10000}, "tcp"); ret.OK {
		t.Fatal("a cancelled caller must stop the reservation")
	}
}

func TestFrpsPortReleaseOutlivesTheCallerContext(t *testing.T) {
	log.Init()
	old := RDB
	client := redis.NewClient(&redis.Options{})
	RDB = client
	t.Cleanup(func() { RDB = old; _ = client.Close() })
	client.AddHook(&frpsPortHook{})
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if ret := UnlockFrpsPort(ctx, "host", 10000, "tcp"); !ret.OK {
		t.Fatalf("a cancelled caller must not leave the port reserved: %+v", ret)
	}
}

func TestFrpsStagingFailureKeepsExistingReservations(t *testing.T) {
	old := RDB
	client := redis.NewClient(&redis.Options{})
	RDB = client
	t.Cleanup(func() { RDB = old; _ = client.Close() })
	hook := &frpsSnapshotHook{failStage: true}
	client.AddHook(hook)
	_, _, ret := ReconcileFrpsPorts(map[string]map[string][]int32{"host": {"tcp": {10000}}}, "0")
	if ret.OK || hook.published || hook.destructive {
		t.Fatalf("failed staging changed live reservations: %+v %+v", ret, hook)
	}
}

func TestFrpsConcurrentAllocationDefersSnapshot(t *testing.T) {
	oldLogger := log.Logger
	log.Init()
	t.Cleanup(func() { log.Logger = oldLogger })
	old := RDB
	client := redis.NewClient(&redis.Options{})
	RDB = client
	t.Cleanup(func() { RDB = old; _ = client.Close() })
	hook := &frpsSnapshotHook{publishResult: 0}
	client.AddHook(hook)
	removed, kept, ret := ReconcileFrpsPorts(map[string]map[string][]int32{"host": {"tcp": {10000}}}, "old-revision")
	if !ret.OK || !hook.published || hook.destructive || removed != 0 || kept != 0 {
		t.Fatalf("concurrent allocation not protected: %+v %+v", ret, hook)
	}
}
