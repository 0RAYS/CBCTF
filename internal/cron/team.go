package cron

import (
	"context"
	"fmt"
	"time"

	"CBCTF/internal/db"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
)

func clearEmptyTeamTask() model.RetVal {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Minute)
	defer cancel()
	root := db.CronDB.WithContext(ctx)
	job, ret := db.InitCronJobRepo(root).GetByUniqueField("name", model.ClearEmptyTeamCronJob)
	if !ret.OK {
		return ret
	}
	contests, _, ret := db.InitContestRepo(root).List(-1, -1)
	if !ret.OK {
		return ret
	}
	contestIDL := make([]uint, 0)
	for _, contest := range contests {
		if !contest.EndedWithin(time.Now(), job.Schedule*2) {
			continue
		}
		contestIDL = append(contestIDL, contest.ID)
	}
	repo := db.InitTeamRepo(root)
	teams, _, ret := repo.List(-1, -1, db.GetOptions{Conditions: map[string]any{"contest_id": contestIDL}})
	if !ret.OK {
		return ret
	}
	teamIDL := make([]uint, 0, len(teams))
	for _, team := range teams {
		teamIDL = append(teamIDL, team.ID)
	}
	userCountMap, ret := repo.CountUsersMap(teamIDL...)
	if !ret.OK {
		return ret
	}
	batch := model.NewBatch(len(teams))
	for _, team := range teams {
		if ctx.Err() != nil {
			return batch.Result(ctx)
		}
		key := fmt.Sprint(team.ID)
		if userCountMap[team.ID] != 0 {
			batch.Skip(key, "not_empty")
			continue
		}
		ret = db.WithTransactionDB(root, func(tx *db.Tx) model.RetVal { return db.InitTeamRepo(tx).Delete(team.ID) })
		if ret.OK {
			batch.Success(key, "deleted")
			log.Logger.Infof("Delete empty team: %d", team.ID)
		} else {
			batch.Fail(key, "delete", ret)
			if model.BatchDependencyFailed(ret) {
				return batch.Result(ctx)
			}
		}
	}
	return batch.Result(ctx)
}
