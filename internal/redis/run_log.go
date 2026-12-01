package redis

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/redis/go-redis/v9"

	"CBCTF/internal/model"
	"CBCTF/internal/utils"
)

// The run logs live for a day, like the detection results they describe.
const (
	runLogTTL        = 24 * time.Hour
	runLogEntryLimit = 1000
	// runLogStaleAfter ends the running state of a log whose task died without
	// reporting the end of its work.
	runLogStaleAfter = 15 * time.Minute
	// runLogListEntryLimit caps the lines of one log in the list of the recent
	// logs, the full log belongs to the view of its target.
	runLogListEntryLimit = 20
)

// runLogIndexKey addresses the recent runs, the newest first.
const runLogIndexKey = "logs:index"

// runLogKey addresses the log of one operation of one target. Every operation
// of a target replaces the log of the target, so the pages show the latest run.
func runLogKey(target, operation string) string {
	return fmt.Sprintf("logs:%s:%s", target, operation)
}

// runLogEntriesKey addresses the lines of one run.
func runLogEntriesKey(id string) string {
	return fmt.Sprintf("logs:%s:entries", id)
}

// runLogTasksKey addresses the tasks that are still working on one run.
func runLogTasksKey(id string) string {
	return fmt.Sprintf("logs:%s:tasks", id)
}

// runLogMember encodes the target and the operation of one run.
func runLogMember(target, operation string) string {
	return target + "|" + operation
}

// parseRunLogMember reads the target and the operation of one run.
func parseRunLogMember(member string) (string, string, bool) {
	target, operation, found := strings.Cut(member, "|")
	if !found || target == "" || operation == "" {
		return "", "", false
	}
	return target, operation, true
}

// StartRunLog begins the log of a new run and returns its id. The id addresses
// the lines of this run, so a later run does not mix its lines into it.
func StartRunLog(ctx context.Context, target, operation, source string) (string, error) {
	id := utils.RandHexStr(16)
	now := time.Now()
	pipe := RDB.TxPipeline()
	pipe.HSet(ctx, runLogKey(target, operation), map[string]any{
		"id":         id,
		"target":     target,
		"operation":  operation,
		"source":     source,
		"started_at": now.Format(time.RFC3339Nano),
		"updated_at": now.Format(time.RFC3339Nano),
	})
	pipe.Expire(ctx, runLogKey(target, operation), runLogTTL)
	pipe.Del(ctx, runLogEntriesKey(id), runLogTasksKey(id))
	pipe.ZAdd(ctx, runLogIndexKey, redis.Z{Score: float64(now.Unix()), Member: runLogMember(target, operation)})
	pipe.ZRemRangeByScore(ctx, runLogIndexKey, "-inf", strconv.FormatInt(now.Add(-runLogTTL).Unix(), 10))
	if _, err := pipe.Exec(ctx); err != nil {
		return "", err
	}
	return id, nil
}

// AppendRunLogEntry adds one progress line to the log of one run.
func AppendRunLogEntry(ctx context.Context, target, operation, id string, entry model.RunLogEntry) error {
	if id == "" {
		return nil
	}
	data, err := json.Marshal(entry)
	if err != nil {
		return err
	}
	entries := runLogEntriesKey(id)
	pipe := RDB.TxPipeline()
	pipe.RPush(ctx, entries, data)
	pipe.LTrim(ctx, entries, -runLogEntryLimit, -1)
	pipe.Expire(ctx, entries, runLogTTL)
	// Only the log the target points at may record the progress.
	current, err := RDB.HGet(ctx, runLogKey(target, operation), "id").Result()
	if err == nil && current == id {
		pipe.HSet(ctx, runLogKey(target, operation), "updated_at", entry.Time.Format(time.RFC3339Nano))
		pipe.Expire(ctx, runLogKey(target, operation), runLogTTL)
	}
	_, err = pipe.Exec(ctx)
	return err
}

// TrackRunLogTask registers a task that works on one run log.
func TrackRunLogTask(ctx context.Context, id, taskID string) error {
	if id == "" {
		return nil
	}
	pipe := RDB.TxPipeline()
	pipe.SAdd(ctx, runLogTasksKey(id), taskID)
	pipe.Expire(ctx, runLogTasksKey(id), runLogTTL)
	_, err := pipe.Exec(ctx)
	return err
}

// FinishRunLogTask removes a task that ended its work on one run log.
func FinishRunLogTask(ctx context.Context, id, taskID string) error {
	if id == "" {
		return nil
	}
	return RDB.SRem(ctx, runLogTasksKey(id), taskID).Err()
}

// LoadRunLogID returns the id of the log of the latest run of one target and
// operation, or an empty id when the target has no such log.
func LoadRunLogID(ctx context.Context, target, operation string) (string, error) {
	id, err := RDB.HGet(ctx, runLogKey(target, operation), "id").Result()
	if errors.Is(err, redis.Nil) {
		return "", nil
	}
	return id, err
}

// LoadRunLog returns the log of the latest run of one target and operation,
// if any.
func LoadRunLog(ctx context.Context, target, operation string) (*model.RunLog, error) {
	values, err := RDB.HGetAll(ctx, runLogKey(target, operation)).Result()
	if err != nil {
		return nil, err
	}
	if len(values) == 0 {
		return nil, nil
	}
	log := &model.RunLog{
		ID:        values["id"],
		Target:    values["target"],
		Kind:      model.RunLogKind(values["target"]),
		Operation: values["operation"],
		Source:    values["source"],
	}
	log.StartedAt, _ = time.Parse(time.RFC3339Nano, values["started_at"])
	updatedAt, _ := time.Parse(time.RFC3339Nano, values["updated_at"])
	lines, err := RDB.LRange(ctx, runLogEntriesKey(log.ID), 0, -1).Result()
	if err != nil {
		return nil, err
	}
	for _, line := range lines {
		var entry model.RunLogEntry
		if err := json.Unmarshal([]byte(line), &entry); err != nil {
			continue
		}
		log.Entries = append(log.Entries, entry)
	}
	active, err := RDB.SCard(ctx, runLogTasksKey(log.ID)).Result()
	if err != nil {
		return nil, err
	}
	log.Running = runLogRunning(active, updatedAt, time.Now())
	return log, nil
}

// ListRunLogs returns the recent runs of the given kinds, the newest first. An
// empty kind list asks for the runs of every kind.
func ListRunLogs(ctx context.Context, kinds []string, limit int) ([]model.RunLog, error) {
	if limit <= 0 {
		limit = 30
	}
	members, err := RDB.ZRevRange(ctx, runLogIndexKey, 0, int64(runLogIndexWindow(limit))).Result()
	if err != nil {
		return nil, err
	}
	type indexedRun struct {
		target    string
		operation string
	}
	indexed := make([]indexedRun, 0, len(members))
	logs := make([]model.RunLog, 0, limit)
	pipe := RDB.Pipeline()
	commands := make([]*redis.MapStringStringCmd, 0, len(members))
	for _, member := range members {
		if len(indexed) >= limit {
			break
		}
		runTarget, operation, ok := parseRunLogMember(member)
		if !ok {
			continue
		}
		if len(kinds) > 0 && !slices.Contains(kinds, model.RunLogKind(runTarget)) {
			continue
		}
		indexed = append(indexed, indexedRun{target: runTarget, operation: operation})
		commands = append(commands, pipe.HGetAll(ctx, runLogKey(runTarget, operation)))
	}
	if _, err := pipe.Exec(ctx); err != nil && !errors.Is(err, redis.Nil) {
		return nil, err
	}
	for index, run := range indexed {
		values, err := commands[index].Result()
		if err != nil {
			return nil, err
		}
		if len(values) == 0 {
			continue
		}
		log := model.RunLog{
			ID:        values["id"],
			Target:    run.target,
			Kind:      model.RunLogKind(run.target),
			Operation: run.operation,
			Source:    values["source"],
		}
		log.StartedAt, _ = time.Parse(time.RFC3339Nano, values["started_at"])
		updatedAt, _ := time.Parse(time.RFC3339Nano, values["updated_at"])
		lines, err := RDB.LRange(ctx, runLogEntriesKey(log.ID), -runLogListEntryLimit, -1).Result()
		if err != nil {
			return nil, err
		}
		for _, line := range lines {
			var entry model.RunLogEntry
			if err := json.Unmarshal([]byte(line), &entry); err != nil {
				continue
			}
			log.Entries = append(log.Entries, entry)
		}
		active, err := RDB.SCard(ctx, runLogTasksKey(log.ID)).Result()
		if err != nil {
			return nil, err
		}
		log.Running = runLogRunning(active, updatedAt, time.Now())
		logs = append(logs, log)
	}
	return logs, nil
}

// runLogRunning tells whether the tasks of one log are still working on it.
// A log whose task died without reporting the end of its work stops running.
func runLogRunning(active int64, updatedAt, now time.Time) bool {
	return active > 0 && now.Sub(updatedAt) < runLogStaleAfter
}

// runLogIndexWindow returns how many entries of the index the list scans. The
// kinds are filtered after the read, so the window has to hold more entries
// than the list returns.
func runLogIndexWindow(limit int) int {
	window := limit * 10
	if window > 500 {
		return 500
	}
	return window
}
