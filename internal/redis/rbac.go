package redis

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strings"
	"time"

	"github.com/redis/go-redis/v9"
	"github.com/vmihailenco/msgpack/v5"

	"CBCTF/internal/i18n"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
)

const (
	userRBACKeyTmpl = "users:rbac:%d"
	userRBACTTL     = 5 * time.Minute
)

func SetUserRBAC(ctx context.Context, userID uint, permissions []string) model.RetVal {
	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	key := fmt.Sprintf(userRBACKeyTmpl, userID)
	data, err := msgpack.Marshal(permissions)
	if err != nil {
		log.Logger.Warningf("Failed to encode user RBAC permissions: %s", err)
		return model.FailRetVal(i18n.Redis.SetError, "Cache", key, err)
	}
	if err := RDB.Set(ctx, key, data, userRBACTTL).Err(); err != nil {
		log.Logger.Warningf("Failed to set user RBAC permissions: %s", err)
		return model.FailRetVal(i18n.Redis.SetError, "Cache", key, err)
	}
	return model.SuccessRetVal()
}

func CheckUserRBAC(ctx context.Context, userID uint, permission string) (bool, model.RetVal) {
	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	key := fmt.Sprintf(userRBACKeyTmpl, userID)
	data, err := RDB.Get(ctx, key).Result()
	if err != nil {
		if errors.Is(err, redis.Nil) {
			return false, model.FailRetVal(i18n.Redis.NotFound, "Cache", key, nil)
		}
		log.Logger.Warningf("Failed to get user RBAC permissions: %s", err)
		return false, model.FailRetVal(i18n.Redis.GetError, "Cache", key, err)
	}
	var permissions []string
	if err := msgpack.Unmarshal([]byte(data), &permissions); err != nil {
		// 缓存项解不开时按未命中返回，中间件回源重建，否则用户会被自己持有的权限拒绝。
		log.Logger.Warningf("Failed to decode user RBAC permissions: %s", err)
		return false, model.FailRetVal(i18n.Redis.NotFound, "Cache", key, err)
	}
	return slices.Contains(permissions, permission), model.SuccessRetVal()
}

func DeleteUserRBAC(userID uint) model.RetVal {
	ctx, cancel := context.WithTimeout(context.Background(), time.Minute)
	defer cancel()
	key := fmt.Sprintf(userRBACKeyTmpl, userID)
	if err := RDB.Del(ctx, key).Err(); err != nil {
		log.Logger.Warningf("Failed to delete user RBAC permissions: %s", err)
		return model.FailRetVal(i18n.Redis.DeleteError, "Cache", key, err)
	}
	return model.SuccessRetVal()
}

func DeleteRBAC() model.RetVal {
	ctx, cancel := context.WithTimeout(context.Background(), time.Minute)
	defer cancel()
	var cursor uint64
	pattern := strings.TrimSuffix(userRBACKeyTmpl, "%d") + "*"
	for {
		keys, nextCursor, err := RDB.Scan(ctx, cursor, pattern, 2000).Result()
		if err != nil {
			log.Logger.Warningf("Failed delete RBAC permissions: %s", err)
			return model.FailRetVal(i18n.Redis.DeleteError, "Cache", pattern, err)
		}

		if len(keys) > 0 {
			pipe := RDB.Pipeline()
			for _, k := range keys {
				pipe.Unlink(ctx, k) // 或 pipe.Del(ctx, k)
			}
			if _, err = pipe.Exec(ctx); err != nil {
				log.Logger.Warningf("Failed delete RBAC permissions: %s", err)
				return model.FailRetVal(i18n.Redis.DeleteError, "Cache", pattern, err)
			}
		}
		cursor = nextCursor
		if cursor == 0 {
			break
		}
	}
	return model.SuccessRetVal()
}
