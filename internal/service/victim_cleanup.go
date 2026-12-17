package service

import (
	"context"
	"fmt"
	"time"

	"gorm.io/gorm"

	"CBCTF/internal/db"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
)

// Called after the flag transaction commits. Only enqueueing is synchronous;
// Kubernetes teardown runs in Asynq, so the request-scoped transaction is never
// handed to an untracked goroutine and this side effect survives a disconnect.
func queueTeamVictimStop(tx *gorm.DB, teamID, challengeID uint) {
	ctx, cancel := context.WithTimeout(context.WithoutCancel(tx.Statement.Context), 10*time.Second)
	defer cancel()
	tx = tx.WithContext(ctx)
	victim, ret := db.InitVictimRepo(tx).HasAliveVictim(teamID, challengeID)
	if !ret.OK {
		return
	}
	if ret = ForceStopVictim(tx, victim); !ret.OK {
		log.Logger.Warningf("Failed to enqueue post-flag victim cleanup: victim_id=%d reason=%v", victim.ID, ret)
	}
}

// stopVictimResources queues a stop for every active victim matched by the
// delete; the stop worker also reads soft-deleted records so it can finish
// cleanup after the owner is removed.
func stopVictimResources(tx *gorm.DB, options db.GetOptions) model.RetVal {
	return stopVictimsForDelete(tx, options, ForceStopVictim)
}

func stopVictimsForDelete(tx *gorm.DB, options db.GetOptions, stop func(*gorm.DB, model.Victim) model.RetVal) model.RetVal {
	victims, _, ret := db.InitVictimRepo(tx).List(-1, -1, options)
	if !ret.OK {
		return ret
	}
	batch := model.NewBatch(len(victims))
	for _, victim := range victims {
		if tx.Statement.Context.Err() != nil {
			return batch.Result(tx.Statement.Context)
		}
		key := fmt.Sprint(victim.ID)
		switch victim.Status {
		case model.WaitingVictimStatus, model.PendingVictimStatus, model.RunningVictimStatus:
		default:
			batch.Skip(key, "not_active")
			continue
		}
		if ret := stop(tx, victim); ret.OK {
			batch.Success(key, "queued")
		} else {
			batch.Fail(key, "stop", ret)
		}
	}
	return batch.Result(tx.Statement.Context)
}
