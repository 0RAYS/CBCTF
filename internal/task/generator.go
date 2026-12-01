package task

import (
	"context"
	"fmt"
	"time"

	"github.com/hibiken/asynq"

	"CBCTF/internal/db"
	"CBCTF/internal/i18n"
	"CBCTF/internal/k8s"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
	"CBCTF/internal/prometheus"
	"CBCTF/internal/redis"
)

const (
	startGeneratorTaskType = "tasks:generator:start"
	stopGeneratorTaskType  = "tasks:generator:stop"
)

// StartGeneratorPayload 生成器启动任务的载荷，题目以快照形式携带。
type StartGeneratorPayload struct {
	Source    model.GeneratorSourceSnapshot
	Generator model.Generator
}

func EnqueueStartGeneratorTask(source model.GeneratorSourceSnapshot, generator model.Generator) (*asynq.TaskInfo, error) {
	return enqueueMsgpackTask(startGeneratorTaskType, StartGeneratorPayload{source, generator}, asynq.MaxRetry(0), asynq.Timeout(3*time.Minute))
}

func HandleStartGeneratorTask(ctx context.Context, t *asynq.Task) error {
	payload, err := decodeMsgpackTask[StartGeneratorPayload](t)
	if err != nil {
		return err
	}
	progress := k8s.NewRunProgress(ctx, payload.Generator.RunLogTarget(), model.RunOperationStart)
	progress.Track()
	defer progress.Finish()
	return db.WithWorkloadLock(ctx, db.WorkloadLockDB, "generator", payload.Generator.ID, func() error {
		cleanupQueued := false
		claimed := false
		err := func() error {
			source := payload.Source
			generator := payload.Generator
			generatorRepo := db.InitGeneratorRepo(db.TaskDB.WithContext(ctx))
			currentGenerator, ret := generatorRepo.GetByID(generator.ID)
			if !ret.OK {
				if ret.Msg == i18n.Model.NotFound {
					log.Logger.Debugf("Start generator skipped: generator_id=%d no longer exists", generator.ID)
					return nil
				}
				return fmt.Errorf("get generator failed: %w", ret.AsError())
			}
			if currentGenerator.Status != model.WaitingGeneratorStatus {
				log.Logger.Infof("Start generator skipped: generator_id=%d status=%s", generator.ID, currentGenerator.Status)
				return nil
			}
			if ret = generatorRepo.UpdateIfStatus(generator.ID, model.WaitingGeneratorStatus, db.UpdateGeneratorOptions{Status: new(model.PendingGeneratorStatus)}); !ret.OK {
				return fmt.Errorf("update generator failed: %w", ret.AsError())
			}
			claimed = true
			generator = currentGenerator
			startCtx, cancel := context.WithTimeout(ctx, 2*time.Minute)
			log.Logger.Infof("Starting generator provisioning: generator_id=%d name=%s source_id=%d", generator.ID, generator.Name, source.SourceID())
			_, ret = k8s.StartGenerator(startCtx, source, generator, progress)
			cancel()
			if !ret.OK {
				prometheus.RecordK8sOperationError("start_generator")
				_ = generatorRepo.UpdateIfStatus(generator.ID, model.PendingGeneratorStatus, db.UpdateGeneratorOptions{Status: new(model.TerminatingGeneratorStatus)})
				if err := EnqueueStopGeneratorTask(generator); err != nil {
					return fmt.Errorf("%w; enqueue cleanup failed: %v", taskResourceError("start generator failed", ret), err)
				}
				cleanupQueued = true
				return taskResourceError("start generator failed", ret)
			}
			ret = generatorRepo.UpdateIfStatus(generator.ID, model.PendingGeneratorStatus, db.UpdateGeneratorOptions{Status: new(model.RunningGeneratorStatus)})
			if !ret.OK {
				return fmt.Errorf("update generator failed: %w", ret.AsError())
			}
			if err := ctx.Err(); err != nil {
				return err
			}
			generator.Status = model.RunningGeneratorStatus
			registerCtx, registerCancel := context.WithTimeout(ctx, 5*time.Second)
			if err := redis.RegisterGenerator(registerCtx, generator); err != nil {
				registerCancel()
				return fmt.Errorf("register generator failed: %w", err)
			}
			registerCancel()
			log.Logger.Infof("Generator is running: generator_id=%d name=%s source_id=%d", generator.ID, generator.Name, source.SourceID())
			return nil
		}()
		if err != nil && claimed && !cleanupQueued {
			cleanupCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), time.Minute)
			defer cancel()
			// The cleanup is a run of its own, its log starts here.
			if _, logErr := redis.StartRunLog(cleanupCtx, payload.Generator.RunLogTarget(), model.RunOperationStop, model.RunSourceManual); logErr != nil {
				log.Logger.Warningf("Failed to start the generator stop log: generator_id=%d error=%v", payload.Generator.ID, logErr)
			}
			stopProgress := k8s.NewRunProgress(cleanupCtx, payload.Generator.RunLogTarget(), model.RunOperationStop)
			stopProgress.Track()
			defer stopProgress.Finish()
			repo := db.InitGeneratorRepo(db.TaskDB.WithContext(cleanupCtx))
			for _, status := range []string{model.PendingGeneratorStatus, model.RunningGeneratorStatus} {
				_ = repo.UpdateIfStatus(payload.Generator.ID, status, db.UpdateGeneratorOptions{Status: new(model.TerminatingGeneratorStatus)})
			}
			if enqueueErr := EnqueueStopGeneratorTask(payload.Generator); enqueueErr != nil {
				_ = redis.UnregisterGenerator(cleanupCtx, payload.Generator)
				ret := k8s.StopGenerator(cleanupCtx, payload.Generator, stopProgress)
				if ret.OK {
					_ = repo.Delete(payload.Generator.ID)
				}
				log.Logger.Warningf("Failed to enqueue generator cleanup after start failure: generator_id=%d error=%v", payload.Generator.ID, enqueueErr)
			}
		}
		return err
	})
}

type StopGeneratorPayload struct {
	Generator model.Generator
}

func EnqueueStopGeneratorTask(generator model.Generator) error {
	_, err := enqueueMsgpackTask(stopGeneratorTaskType, StopGeneratorPayload{generator}, asynq.MaxRetry(3), asynq.Timeout(2*time.Minute))
	return err
}

func HandleStopGeneratorTask(ctx context.Context, t *asynq.Task) error {
	payload, err := decodeMsgpackTask[StopGeneratorPayload](t)
	if err != nil {
		return err
	}
	progress := k8s.NewRunProgress(ctx, payload.Generator.RunLogTarget(), model.RunOperationStop)
	progress.Track()
	defer progress.Finish()
	return db.WithWorkloadLock(ctx, db.WorkloadLockDB, "generator", payload.Generator.ID, func() error {
		generatorRepo := db.InitGeneratorRepo(db.TaskDB.WithContext(ctx))
		generator, ret := generatorRepo.GetByID(payload.Generator.ID)
		if !ret.OK {
			if ret.Msg == i18n.Model.NotFound {
				log.Logger.Debugf("Stop generator skipped: generator_id=%d no longer exists", payload.Generator.ID)
				return nil
			}
			return fmt.Errorf("get generator failed: %w", ret.AsError())
		}
		log.Logger.Infof("Stopping generator: generator_id=%d name=%s challenge_id=%d", generator.ID, generator.Name, generator.ChallengeID)
		unregisterCtx, unregisterCancel := context.WithTimeout(ctx, 5*time.Second)
		if err := redis.UnregisterGenerator(unregisterCtx, generator); err != nil {
			log.Logger.Warningf("Failed to unregister generator before stop: generator_id=%d error=%v", generator.ID, err)
		}
		unregisterCancel()
		stopCtx, cancel := context.WithTimeout(ctx, time.Minute)
		ret = k8s.StopGenerator(stopCtx, generator, progress)
		cancel()
		if !ret.OK {
			prometheus.RecordK8sOperationError("stop_generator")
			return fmt.Errorf("stop generator failed: %w", ret.AsError())
		}
		ret = generatorRepo.Delete(generator.ID)
		if !ret.OK {
			return fmt.Errorf("delete generator failed: %w", ret.AsError())
		}
		log.Logger.Infof("Generator stopped: generator_id=%d name=%s challenge_id=%d", generator.ID, generator.Name, generator.ChallengeID)
		return nil
	})
}
