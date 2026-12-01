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

// imageProgressTimeout bounds one write of a progress line. The write outlives
// the task, so it does not inherit the cancellation of the task.
const imageProgressTimeout = 5 * time.Second

// ImageProgress reports the progress of one image operation. The lines land in
// the log of the scope, so the page shows the run while it lasts. A nil
// progress and a progress without a scope drop the lines.
type ImageProgress struct {
	ctx       context.Context
	scope     string
	operation string
	taskID    string
}

// NewImageProgress starts reporting the progress of one operation of a scope.
func NewImageProgress(ctx context.Context, scope, operation string) *ImageProgress {
	return &ImageProgress{
		ctx:       context.WithoutCancel(ctx),
		scope:     scope,
		operation: operation,
		taskID:    utils.RandHexStr(8),
	}
}

// Track registers the task as working on the log, so the page knows the
// operation is still running.
func (p *ImageProgress) Track() {
	if p == nil || p.scope == "" {
		return
	}
	ctx, cancel := context.WithTimeout(p.ctx, imageProgressTimeout)
	defer cancel()
	id, err := redis.LoadImageLogID(ctx, p.scope, p.operation)
	if err != nil {
		log.Logger.Warningf("Failed to read the image operation log: error=%v", err)
		return
	}
	if id == "" {
		return
	}
	if err := redis.TrackImageLogTask(ctx, id, p.taskID); err != nil {
		log.Logger.Warningf("Failed to track the image operation: error=%v", err)
	}
}

// Finish removes the task from the log of the operation.
func (p *ImageProgress) Finish() {
	if p == nil || p.scope == "" {
		return
	}
	ctx, cancel := context.WithTimeout(p.ctx, imageProgressTimeout)
	defer cancel()
	id, err := redis.LoadImageLogID(ctx, p.scope, p.operation)
	if err != nil {
		log.Logger.Warningf("Failed to read the image operation log: error=%v", err)
		return
	}
	if id == "" {
		return
	}
	if err := redis.FinishImageLogTask(ctx, id, p.taskID); err != nil {
		log.Logger.Warningf("Failed to finish the image operation: error=%v", err)
	}
}

// Info reports a line that describes the progress of the operation.
func (p *ImageProgress) Info(format string, args ...any) {
	p.write(model.ImageLogLevelInfo, format, args...)
}

// Warn reports a line about something that did not work as planned.
func (p *ImageProgress) Warn(format string, args ...any) {
	p.write(model.ImageLogLevelWarn, format, args...)
}

// Fail reports a line about a failed part of the operation.
func (p *ImageProgress) Fail(format string, args ...any) {
	p.write(model.ImageLogLevelError, format, args...)
}

func (p *ImageProgress) write(level, format string, args ...any) {
	if p == nil || p.scope == "" {
		return
	}
	ctx, cancel := context.WithTimeout(p.ctx, imageProgressTimeout)
	defer cancel()
	id, err := redis.LoadImageLogID(ctx, p.scope, p.operation)
	if err != nil {
		log.Logger.Warningf("Failed to read the image operation log: error=%v", err)
		return
	}
	if id == "" {
		return
	}
	entry := model.ImageLogEntry{
		Time:    time.Now(),
		Level:   level,
		Message: fmt.Sprintf(format, args...),
	}
	if err := redis.AppendImageLogEntry(ctx, p.scope, p.operation, id, entry); err != nil {
		log.Logger.Warningf("Failed to append the image log entry: error=%v", err)
	}
}
