package cron

import (
	"context"
	"fmt"
	"time"

	"CBCTF/internal/db"
	"CBCTF/internal/i18n"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
	"CBCTF/internal/service"
	"CBCTF/internal/task"
)

func warmChallengeImagesTask() model.RetVal {
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Minute)
	defer cancel()
	challenges, ret := db.InitChallengeRepo(db.CronDB.WithContext(ctx)).ListForUnfinishedContests(time.Now())
	if !ret.OK {
		return ret
	}
	batch := model.NewBatch(len(challenges))
	for _, challenge := range challenges {
		if ctx.Err() != nil {
			return batch.Result(ctx)
		}
		if err := task.EnqueuePrepullTask(service.ChallengeImages(challenge)); err != nil {
			log.Logger.Warningf("Scheduled warmup enqueue failed: challenge_id=%d error=%v", challenge.ID, err)
			batch.Fail(fmt.Sprint(challenge.ID), "enqueue", model.FailRetVal(i18n.Task.EnqueueError, "Challenge", fmt.Sprintf("challenge_id=%d", challenge.ID), err))
			return batch.Result(ctx)
		}
		batch.Success(fmt.Sprint(challenge.ID), "queued")
	}
	return batch.Result(ctx)
}
