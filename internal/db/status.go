package db

import (
	"fmt"
	"time"

	"gorm.io/gorm"

	"CBCTF/internal/i18n"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
)

// updateRunStatus counts a run of a scheduled record and stores when it happened.
func updateRunStatus[M model.Model](repo *BaseRepo[M], id uint, success bool, last time.Time) model.RetVal {
	updates := map[string]any{
		"failure":      gorm.Expr("failure + 1"),
		"failure_last": last,
	}
	if success {
		updates = map[string]any{
			"success":      gorm.Expr("success + 1"),
			"success_last": last,
		}
	}
	target := fmt.Sprintf("id=%d", id)
	res := repo.DB.Model(new(M)).Where("id = ?", id).Updates(updates)
	if res.Error != nil {
		log.Logger.Warningf("Failed to update %s: %s (target=%s)", model.Name(*new(M)), res.Error, target)
		return model.FailRetVal(i18n.Model.UpdateError, model.Name(*new(M)), target, res.Error)
	}
	if res.RowsAffected == 0 {
		return model.FailRetVal(i18n.Model.NotFound, model.Name(*new(M)), target, nil)
	}
	return model.SuccessRetVal()
}
