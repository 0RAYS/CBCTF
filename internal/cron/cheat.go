package cron

import (
	"context"
	"fmt"
	"time"

	"CBCTF/internal/db"
	"CBCTF/internal/model"
	"CBCTF/internal/service"
)

func checkCheatTask() model.RetVal {
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Minute)
	defer cancel()
	root := db.CronDB.WithContext(ctx)
	job, ret := db.InitCronJobRepo(root).GetByUniqueField("name", model.CheckCheatCronJob)
	if !ret.OK {
		return ret
	}
	contests, _, ret := db.InitContestRepo(root).List(-1, -1)
	if !ret.OK {
		return ret
	}
	batch := model.NewBatch(len(contests))
	for _, contest := range contests {
		if ctx.Err() != nil {
			return batch.Result(ctx)
		}
		key := fmt.Sprint(contest.ID)
		if !contest.EndedWithin(time.Now(), job.Schedule*2) {
			batch.Skip(key, "outside_scan_window")
			continue
		}
		ret := service.RunCheatChecks(root, contest)
		batch.Record(key, "scan", ret)
		if !ret.OK && model.BatchDependencyFailed(ret) {
			return batch.Result(ctx)
		}
	}
	return batch.Result(ctx)
}
