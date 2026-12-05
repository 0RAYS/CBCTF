package db

import (
	"fmt"
	"time"

	"gorm.io/gorm"

	"CBCTF/internal/i18n"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
)

type GeneratorRepo struct {
	BaseRepo[model.Generator]
}

type UpdateGeneratorOptions struct {
	Name        *string
	Success     *int64
	SuccessLast *time.Time
	Failure     *int64
	FailureLast *time.Time
	Status      *string
}

func (u UpdateGeneratorOptions) Convert2Map() map[string]any {
	options := make(map[string]any)
	if u.Name != nil {
		options["name"] = u.Name
	}
	if u.Success != nil {
		options["success"] = u.Success
	}
	if u.SuccessLast != nil {
		options["success_last"] = u.SuccessLast
	}
	if u.Failure != nil {
		options["failure"] = u.Failure
	}
	if u.FailureLast != nil {
		options["failure_last"] = u.FailureLast
	}
	if u.Status != nil {
		options["status"] = u.Status
	}
	return options
}

type DiffUpdateGeneratorOptions struct {
	Success int64
	Failure int64
}

func (d DiffUpdateGeneratorOptions) Convert2Expr() map[string]any {
	options := make(map[string]any)
	if d.Success != 0 {
		options["success"] = gorm.Expr("success + ?", d.Success)
	}
	if d.Failure != 0 {
		options["failure"] = gorm.Expr("failure + ?", d.Failure)
	}
	return options
}

func InitGeneratorRepo(tx *gorm.DB) *GeneratorRepo {
	return &GeneratorRepo{
		DB: tx,
	}
}

// UpdateIfStatus prevents stale workers/requests from overwriting a stop.
func (g *GeneratorRepo) UpdateIfStatus(id uint, expected string, options UpdateGeneratorOptions) model.RetVal {
	target := fmt.Sprintf("id=%d,status=%s", id, expected)
	res := g.DB.Model(&model.Generator{}).Where("id = ? AND status = ?", id, expected).Updates(options.Convert2Map())
	if res.Error != nil {
		return model.FailRetVal(i18n.Model.Generator.UpdateError, "Generator", target, res.Error)
	}
	if res.RowsAffected == 0 {
		return model.FailRetVal(i18n.Model.Generator.NotAvailable, "Generator", target, nil)
	}
	return model.SuccessRetVal()
}

func (g *GeneratorRepo) UpdateStatus(id uint, success bool, last time.Time) model.RetVal {
	return updateRunStatus(&g.BaseRepo, id, success, last)
}

func (g *GeneratorRepo) Delete(idL ...uint) model.RetVal {
	if len(idL) == 0 {
		return model.SuccessRetVal()
	}
	for _, id := range idL {
		if ret := g.Update(id, UpdateGeneratorOptions{Status: new(model.StoppedGeneratorStatus)}); !ret.OK {
			return ret
		}
	}
	if res := g.DB.Model(&model.Generator{}).Where("id IN ?", idL).Delete(&model.Generator{}); res.Error != nil {
		target := fmt.Sprintf("id=%v", idL)
		log.Logger.Warningf("Failed to delete Generator: %s (target=%s)", res.Error, target)
		return model.FailRetVal(i18n.Model.Generator.DeleteError, "Generator", target, res.Error)
	}
	return model.SuccessRetVal()
}

func (g *GeneratorRepo) DeleteByChallengeID(challengeIDL ...uint) model.RetVal {
	return g.cascadeDeleteByField(g.Delete, "challenge_id", challengeIDL...)
}

func (g *GeneratorRepo) DeleteByContestID(contestIDL ...uint) model.RetVal {
	return g.cascadeDeleteByField(g.Delete, "contest_id", contestIDL...)
}
