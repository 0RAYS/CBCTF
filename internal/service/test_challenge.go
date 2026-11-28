package service

import (
	"context"
	"os"
	"time"

	"gorm.io/gorm"

	"CBCTF/internal/db"
	"CBCTF/internal/i18n"
	"CBCTF/internal/k8s"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
	"CBCTF/internal/redis"
	"CBCTF/internal/view"
)

// GenTestAttachment 不使用任务队列生成附件, 直接生成
func GenTestAttachment(tx *gorm.DB, challenge model.Challenge) model.RetVal {
	challengeFlags, _, ret := db.InitChallengeFlagRepo(tx).List(-1, -1, db.GetOptions{
		Conditions: map[string]any{"challenge_id": challenge.ID},
		Sort:       []string{"id ASC"},
	})
	if !ret.OK {
		return ret
	}
	var flags []string
	for _, flag := range challengeFlags {
		flags = append(flags, flag.Value)
	}
	if info, err := os.Stat(challenge.AttachmentCachePath(0, flags)); err == nil && info.Size() > 0 {
		return model.SuccessRetVal()
	}
	generator, lockToken, ret := GetGenerator(tx, challenge)
	if !ret.OK {
		return ret
	}
	defer func() {
		if lockToken == "" {
			return
		}
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		if err := redis.UnlockGeneratorAttachment(ctx, generator.ID, lockToken); err != nil {
			log.Logger.Warningf("Failed to unlock test generator attachment: generator_id=%d error=%v", generator.ID, err)
		}
	}()
	current, getRet := db.InitGeneratorRepo(tx).GetByID(generator.ID)
	if !getRet.OK {
		return getRet
	}
	generator = current
	log.Logger.Infof("Generating test attachment: challenge_id=%d generator_id=%d", challenge.ID, generator.ID)
	ctx, cancel := context.WithTimeout(tx.Statement.Context, time.Minute)
	ret = k8s.GenAttachment(ctx, challenge, generator, 0, flags)
	cancel()
	generatorRepo := db.InitGeneratorRepo(tx)
	if statusRet := generatorRepo.UpdateStatus(generator.ID, ret.OK, time.Now()); !statusRet.OK {
		log.Logger.Warningf("Failed to record test attachment outcome: generator_id=%d reason=%v", generator.ID, statusRet)
	}
	if !ret.OK && (ret.Msg == i18n.Model.NotFound || ret.Msg == i18n.K8S.NotFound) {
		unregisterCtx, unregisterCancel := context.WithTimeout(context.Background(), 5*time.Second)
		if err := redis.UnregisterGenerator(unregisterCtx, generator); err != nil {
			log.Logger.Warningf("Failed to unregister test generator: generator_id=%d error=%v", generator.ID, err)
		}
		unregisterCancel()
		if deleteRet := generatorRepo.Delete(generator.ID); !deleteRet.OK {
			return deleteRet
		}
	}
	if ret.OK {
		log.Logger.Infof("Test attachment generated: challenge_id=%d generator_id=%d", challenge.ID, generator.ID)
	}
	return ret
}

func GetTestChallengeStatus(tx *gorm.DB, userID uint, challenge model.Challenge) view.ChallengeStatusView {
	status := view.ChallengeStatusView{
		Attempts: 0,
		Init:     true,
		Solved:   false,
		FileName: buildSourceFileName(tx, challenge, 0),
	}
	if challenge.RangeConfig != nil {
		status.Remote = GetRangeTestStatus(tx, userID, challenge)
		return status
	}
	status.Remote = GetVictimStatus(tx, 0, challenge.ID, challenge)
	return status
}

func StopTestVictim(tx *gorm.DB, userID uint, challenge model.Challenge) model.RetVal {
	if challenge.RangeConfig != nil {
		victim, ret := db.InitVictimRepo(tx).GetRangeTestVictim(userID, challenge.ID, rangeAliveStatuses)
		if !ret.OK {
			if ret.Msg == i18n.Model.NotFound {
				return model.SuccessRetVal()
			}
			return ret
		}
		return StopRange(tx, victim)
	}
	victim, ret := db.InitVictimRepo(tx).HasAliveVictim(0, challenge.ID)
	if !ret.OK {
		return ret
	}
	return StopVictim(tx, victim)
}
