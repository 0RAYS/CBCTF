package redis

import (
	"context"
	"testing"

	"CBCTF/internal/log"

	"github.com/redis/go-redis/v9"
)

type metricsReadHook struct{}

func (metricsReadHook) DialHook(next redis.DialHook) redis.DialHook { return next }
func (metricsReadHook) ProcessPipelineHook(next redis.ProcessPipelineHook) redis.ProcessPipelineHook {
	return next
}
func (metricsReadHook) ProcessHook(_ redis.ProcessHook) redis.ProcessHook {
	return func(_ context.Context, cmd redis.Cmder) error {
		cmd.(*redis.StringSliceCmd).SetVal([]string{`{"timestamp":"first","cpu":1}`, `broken`, `{"timestamp":"last","cpu":2}`})
		return nil
	}
}
func TestMetricDecodeFailureDoesNotTruncateLaterSamples(t *testing.T) {
	old, oldLogger := RDB, log.Logger
	client := redis.NewClient(&redis.Options{})
	client.AddHook(metricsReadHook{})
	RDB = client
	log.Init()
	t.Cleanup(func() { RDB, log.Logger = old, oldLogger; _ = client.Close() })
	metrics, skipped, ret := GetMetrics(context.Background())
	if !ret.OK || skipped != 1 || len(metrics) != 2 || metrics[1].Timestamp != "last" {
		t.Fatalf("lost later samples: %+v skipped=%d %+v", metrics, skipped, ret)
	}
}

func TestCollectMetricsWorksBeforeDataDirectoryExists(t *testing.T) {
	t.Chdir(t.TempDir())
	metrics, err := CollectMetrics()
	if err != nil {
		t.Fatal(err)
	}
	if metrics == nil || metrics.Disk < 0 || metrics.CPU < 0 {
		t.Fatalf("unexpected metrics: %+v", metrics)
	}
}
