package service

import (
	"context"
	"time"

	"CBCTF/internal/i18n"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
	"CBCTF/internal/redis"
)

// runLogListLimit caps the recent runs of one domain.
const runLogListLimit = 20

// LoadRunLogs returns the logs of one target and its operations.
func LoadRunLogs(ctx context.Context, target string) ([]model.RunLog, model.RetVal) {
	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	logs := make([]model.RunLog, 0, 2)
	for _, operation := range []string{model.RunOperationStart, model.RunOperationStop} {
		runLog, err := redis.LoadRunLog(ctx, target, operation)
		if err != nil {
			log.Logger.Warningf("Failed to load the run log: target=%s operation=%s error=%v", target, operation, err)
			continue
		}
		if runLog != nil {
			logs = append(logs, *runLog)
		}
	}
	return logs, model.SuccessRetVal()
}

// ListRunLogs returns the recent runs of the given kinds, the newest first.
func ListRunLogs(ctx context.Context, kinds []string) ([]model.RunLog, model.RetVal) {
	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	logs, err := redis.ListRunLogs(ctx, kinds, runLogListLimit)
	if err != nil {
		log.Logger.Warningf("Failed to load the run logs: error=%v", err)
		return nil, model.FailRetVal(i18n.Redis.GetError, "RunLog", "", err)
	}
	return logs, model.SuccessRetVal()
}
