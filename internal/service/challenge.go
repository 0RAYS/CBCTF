package service

import (
	"database/sql"
	"fmt"

	"gorm.io/gorm"

	"CBCTF/internal/db"
	"CBCTF/internal/dto"
	"CBCTF/internal/i18n"
	"CBCTF/internal/model"
	"CBCTF/internal/utils"
)

func CreateChallenge(tx *gorm.DB, form dto.CreateChallengeForm) (model.Challenge, model.RetVal) {
	var result model.Challenge
	ret := db.WithTransactionDB(tx, func(tx *gorm.DB) model.RetVal {
		challengeRepo, challengeFlagRepo := db.InitChallengeRepo(tx), db.InitChallengeFlagRepo(tx)
		hidden := form.ContestID != 0
		if form.Hidden != nil {
			hidden = *form.Hidden
		}
		var attempt int64
		if form.Attempt != nil {
			attempt = *form.Attempt
		}
		options := model.Challenge{
			RandID:          utils.UUID(),
			ContestID:       sql.Null[uint]{V: form.ContestID, Valid: form.ContestID > 0},
			Name:            form.Name,
			Description:     form.Description,
			Type:            form.Type,
			Category:        form.Category,
			GeneratorImage:  form.GeneratorImage,
			NetworkPolicies: form.NetworkPolicies,
			Hidden:          hidden,
			Attempt:         attempt,
			Hints:           form.Hints,
			Tags:            form.Tags,
		}
		var podFlagOptions []model.ChallengeFlag
		if form.Type == model.PodsChallengeType {
			template, flags, rangeConfig, ret := buildChallengeTemplate(form.DockerCompose)
			if !ret.OK {
				return ret
			}
			options.Template = template
			options.RangeConfig = rangeConfig
			podFlagOptions = flags
		}
		challenge, ret := challengeRepo.Create(options)
		if !ret.OK {
			return ret
		}
		switch form.Type {
		case model.StaticChallengeType, model.DynamicChallengeType:
			for _, flag := range form.Flags {
				if _, ret = challengeFlagRepo.Create(newChallengeFlag(challenge.ID, flag)); !ret.OK {
					return ret
				}
			}
		case model.PodsChallengeType:
			for _, flag := range podFlagOptions {
				if _, ret = challengeFlagRepo.Create(model.NewChallengeFlag(challenge.ID, flag.Value, flag.Binding)); !ret.OK {
					return ret
				}
			}
		default:
			return model.FailRetVal(i18n.Model.Challenge.InvalidType, "Challenge", fmt.Sprintf("challenge_id=%d,type=%s", challenge.ID, form.Type), nil)
		}
		warmChallengeImages(challenge)
		result, ret = challengeRepo.GetByID(challenge.ID, db.GetOptions{
			Preloads: map[string]db.GetOptions{"ChallengeFlags": {}},
		})
		return ret
	})
	return result, ret
}

// newChallengeFlag 返回带默认计分参数的 flag。
func newChallengeFlag(challengeID uint, value string) model.ChallengeFlag {
	return model.NewChallengeFlag(challengeID, value, model.FlagBinding{})
}

func UpdateChallenge(tx *gorm.DB, challenge model.Challenge, form dto.UpdateChallengeForm) model.RetVal {
	challenge, ret := GetChallengeWithFlags(tx, challenge)
	if !ret.OK {
		return ret
	}
	contest := model.Contest{}
	if challenge.ContestID.Valid {
		contest, ret = db.InitContestRepo(tx).GetByID(challenge.ContestID.V)
		if !ret.OK {
			return ret
		}
	}
	return db.WithTransactionDB(tx, func(tx *gorm.DB) (result model.RetVal) {
		defer func() {
			if result.OK {
				if updated, ret := db.InitChallengeRepo(tx).GetByID(challenge.ID); ret.OK {
					warmChallengeImages(updated)
				}
			}
		}()
		switch challenge.Type {
		case model.StaticChallengeType, model.DynamicChallengeType:
			if ret := syncChallengeFlags(tx, contest, challenge, form.Flags); !ret.OK {
				return ret
			}
			return db.InitChallengeRepo(tx).Update(challenge.ID, db.UpdateChallengeOptions{
				Name:           form.Name,
				Description:    form.Description,
				Category:       form.Category,
				GeneratorImage: form.GeneratorImage,
				Hidden:         form.Hidden,
				Attempt:        form.Attempt,
				Hints:          form.Hints,
				Tags:           form.Tags,
			})
		case model.PodsChallengeType:
			if form.DockerCompose != nil {
				template, flags, rangeConfig, ret := buildChallengeTemplate(*form.DockerCompose)
				if !ret.OK {
					return ret
				}
				if ret = db.InitChallengeRepo(tx).Update(challenge.ID, db.UpdateChallengeOptions{
					Name:            form.Name,
					Description:     form.Description,
					Category:        form.Category,
					NetworkPolicies: form.NetworkPolicies,
					Template:        &template,
					RangeConfig:     &rangeConfig,
					Hidden:          form.Hidden,
					Attempt:         form.Attempt,
					Hints:           form.Hints,
					Tags:            form.Tags,
				}); !ret.OK {
					return ret
				}
				return ReconcileChallengeFlags(tx, challenge, flags)
			}
			return db.InitChallengeRepo(tx).Update(challenge.ID, db.UpdateChallengeOptions{
				Name:            form.Name,
				Description:     form.Description,
				Category:        form.Category,
				NetworkPolicies: form.NetworkPolicies,
				Hidden:          form.Hidden,
				Attempt:         form.Attempt,
				Hints:           form.Hints,
				Tags:            form.Tags,
			})
		default:
			return model.FailRetVal(i18n.Model.Challenge.InvalidType, "Challenge", fmt.Sprintf("challenge_id=%d,type=%s", challenge.ID, challenge.Type), nil)
		}
	})
}

// syncChallengeFlags 让题目的 flag 集合与提交结果保持一致。
// 值变化时保留 flag id 并推进代次，未解出队伍的答案按新模板重新渲染。
func syncChallengeFlags(tx *gorm.DB, contest model.Contest, challenge model.Challenge, flags []struct {
	ID    uint   `form:"id" json:"id"`
	Value string `form:"value" json:"value"`
}) model.RetVal {
	repo := db.InitChallengeFlagRepo(tx)
	existing := make(map[uint]model.ChallengeFlag, len(challenge.ChallengeFlags))
	for _, flag := range challenge.ChallengeFlags {
		existing[flag.ID] = flag
	}
	kept := make(map[uint]struct{}, len(flags))
	for _, flag := range flags {
		old, ok := existing[flag.ID]
		if !ok {
			if _, ret := repo.Create(newChallengeFlag(challenge.ID, flag.Value)); !ret.OK {
				return ret
			}
			continue
		}
		kept[flag.ID] = struct{}{}
		if old.Value == flag.Value {
			continue
		}
		generation := old.Generation + 1
		value := flag.Value
		if ret := repo.Update(old.ID, db.UpdateChallengeFlagOptions{
			Value:      &value,
			Generation: &generation,
		}); !ret.OK {
			return ret
		}
		if contest.ID == 0 {
			continue
		}
		if ret := RerenderTeamFlagValues(tx, contest, old, value); !ret.OK {
			return ret
		}
	}
	removed := make([]uint, 0)
	for id := range existing {
		if _, ok := kept[id]; !ok {
			removed = append(removed, id)
		}
	}
	return repo.Delete(removed...)
}
