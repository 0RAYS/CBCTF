package k8s

import (
	"context"
	"fmt"
	"time"

	"CBCTF/internal/log"
	"CBCTF/internal/model"
	"CBCTF/internal/redis"
	"CBCTF/internal/utils"
)

// runProgressTimeout bounds one write of a progress line. The write outlives
// the task, so it does not inherit the cancellation of the task.
const runProgressTimeout = 5 * time.Second

// RunProgress reports the progress of one run. The lines land in the log of
// the target, so the page shows the run while it lasts. A nil progress and a
// progress without a target drop the lines.
type RunProgress struct {
	ctx       context.Context
	target    string
	operation string
	taskID    string
}

// NewRunProgress starts reporting the progress of one operation of a target.
func NewRunProgress(ctx context.Context, target, operation string) *RunProgress {
	return &RunProgress{
		ctx:       context.WithoutCancel(ctx),
		target:    target,
		operation: operation,
		taskID:    utils.RandHexStr(8),
	}
}

// Track registers the task as working on the log, so the page knows the
// operation is still running.
func (p *RunProgress) Track() {
	if p == nil || p.target == "" {
		return
	}
	ctx, cancel := context.WithTimeout(p.ctx, runProgressTimeout)
	defer cancel()
	id, err := redis.LoadRunLogID(ctx, p.target, p.operation)
	if err != nil {
		log.Logger.Warningf("Failed to read the run log: target=%s operation=%s error=%v", p.target, p.operation, err)
		return
	}
	if id == "" {
		return
	}
	if err := redis.TrackRunLogTask(ctx, id, p.taskID); err != nil {
		log.Logger.Warningf("Failed to track the run: target=%s operation=%s error=%v", p.target, p.operation, err)
	}
}

// Finish removes the task from the log of the operation.
func (p *RunProgress) Finish() {
	if p == nil || p.target == "" {
		return
	}
	ctx, cancel := context.WithTimeout(p.ctx, runProgressTimeout)
	defer cancel()
	id, err := redis.LoadRunLogID(ctx, p.target, p.operation)
	if err != nil {
		log.Logger.Warningf("Failed to read the run log: target=%s operation=%s error=%v", p.target, p.operation, err)
		return
	}
	if id == "" {
		return
	}
	if err := redis.FinishRunLogTask(ctx, id, p.taskID); err != nil {
		log.Logger.Warningf("Failed to finish the run: target=%s operation=%s error=%v", p.target, p.operation, err)
	}
}

// Info reports a line that describes the progress of the run.
func (p *RunProgress) Info(format string, args ...any) {
	p.write(model.LogLevelInfo, format, args...)
}

// Warn reports a line about something that did not work as planned.
func (p *RunProgress) Warn(format string, args ...any) {
	p.write(model.LogLevelWarn, format, args...)
}

// Fail reports a line about a failed part of the run.
func (p *RunProgress) Fail(format string, args ...any) {
	p.write(model.LogLevelError, format, args...)
}

func (p *RunProgress) write(level, format string, args ...any) {
	if p == nil || p.target == "" {
		return
	}
	ctx, cancel := context.WithTimeout(p.ctx, runProgressTimeout)
	defer cancel()
	id, err := redis.LoadRunLogID(ctx, p.target, p.operation)
	if err != nil {
		log.Logger.Warningf("Failed to read the run log: target=%s operation=%s error=%v", p.target, p.operation, err)
		return
	}
	if id == "" {
		return
	}
	entry := model.RunLogEntry{
		Time:    time.Now(),
		Level:   level,
		Message: fmt.Sprintf(format, args...),
	}
	if err := redis.AppendRunLogEntry(ctx, p.target, p.operation, id, entry); err != nil {
		log.Logger.Warningf("Failed to append the run log entry: target=%s operation=%s error=%v", p.target, p.operation, err)
	}
}
