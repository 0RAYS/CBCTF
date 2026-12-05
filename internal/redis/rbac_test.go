package redis

import (
	"context"
	"fmt"
	"os"
	"testing"
	"time"

	"github.com/redis/go-redis/v9"

	"CBCTF/internal/i18n"
	"CBCTF/internal/log"
)

// Run against an isolated Redis: CBCTF_TEST_REDIS_ADDR=127.0.0.1:6379 go test ./internal/redis.
// Uses a unique user id and never flushes the database.
func TestCorruptRBACEntryIsAMiss(t *testing.T) {
	addr := os.Getenv("CBCTF_TEST_REDIS_ADDR")
	if addr == "" {
		t.Skip("CBCTF_TEST_REDIS_ADDR is not set")
	}
	log.Init()
	previous := RDB
	RDB = redis.NewClient(&redis.Options{Addr: addr})
	t.Cleanup(func() { _ = RDB.Close(); RDB = previous })
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	userID := uint(time.Now().UnixNano())
	key := fmt.Sprintf(userRBACKeyTmpl, userID)
	t.Cleanup(func() { RDB.Del(context.Background(), key) })

	if ret := SetUserRBAC(ctx, userID, []string{"challenge:read"}); !ret.OK {
		t.Fatal(ret)
	}
	pass, ret := CheckUserRBAC(ctx, userID, "challenge:read")
	if !ret.OK || !pass {
		t.Fatalf("cached permission: pass=%t ret=%+v", pass, ret)
	}

	if err := RDB.Set(ctx, key, "not-msgpack", userRBACTTL).Err(); err != nil {
		t.Fatal(err)
	}
	pass, ret = CheckUserRBAC(ctx, userID, "challenge:read")
	if ret.OK || ret.Msg != i18n.Redis.NotFound {
		t.Fatalf("a corrupt entry must read as a cache miss, got pass=%t ret=%+v", pass, ret)
	}
}
