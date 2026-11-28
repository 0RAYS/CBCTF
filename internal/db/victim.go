package db

import (
	"database/sql"
	"fmt"
	"time"

	"gorm.io/gorm"

	"CBCTF/internal/i18n"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
)

type VictimRepo struct {
	BaseRepo[model.Victim]
}

type UpdateVictimOptions struct {
	Start            *time.Time
	Duration         *time.Duration
	Spec             *model.VictimSpec
	Resources        *model.VictimResources
	Endpoints        *model.Endpoints
	ExposedEndpoints *model.Endpoints
	Status           *string
	Kind             *string
	TemplateKey      *string
	TeamID           *sql.Null[uint]
	LeaseExpireAt    *time.Time
	AccessKey        *string
}

func (u UpdateVictimOptions) Convert2Map() map[string]any {
	options := make(map[string]any)
	if u.Start != nil {
		options["start"] = *u.Start
	}
	if u.Duration != nil {
		options["duration"] = *u.Duration
	}
	if u.Spec != nil {
		options["spec"] = *u.Spec
	}
	if u.Resources != nil {
		options["resources"] = *u.Resources
	}
	if u.Endpoints != nil {
		options["endpoints"] = *u.Endpoints
	}
	if u.ExposedEndpoints != nil {
		options["exposed_endpoints"] = *u.ExposedEndpoints
	}
	if u.Status != nil {
		options["status"] = *u.Status
	}
	if u.Kind != nil {
		options["kind"] = *u.Kind
	}
	if u.TemplateKey != nil {
		options["template_key"] = *u.TemplateKey
	}
	if u.TeamID != nil {
		options["team_id"] = *u.TeamID
	}
	if u.LeaseExpireAt != nil {
		options["lease_expire_at"] = *u.LeaseExpireAt
	}
	if u.AccessKey != nil {
		options["access_key"] = *u.AccessKey
	}
	return options
}

func InitVictimRepo(tx *gorm.DB) *VictimRepo {
	return &VictimRepo{
		DB: tx,
	}
}

// Create skips generic uniqueness preflight queries. Victims use a database
// generated primary key and have no natural unique key to validate here.
func (v *VictimRepo) Create(victim model.Victim) (model.Victim, model.RetVal) {
	if res := v.DB.Model(&model.Victim{}).Create(&victim); res.Error != nil {
		log.Logger.Warningf("Failed to create Victim: %s", res.Error)
		return model.Victim{}, model.FailRetVal(i18n.Model.CreateError, model.Name(model.Victim{}), "", res.Error)
	}
	return victim, model.SuccessRetVal()
}

// UpdateIfStatus updates startup-owned fields directly only if the victim is
// still in the expected state. This avoids the generic read-before-write while
// preventing startup from overwriting a concurrent stop transition.
func (v *VictimRepo) UpdateIfStatus(id uint, expectedStatus string, options UpdateVictimOptions) model.RetVal {
	data := options.Convert2Map()
	if len(data) == 0 {
		return model.SuccessRetVal()
	}
	res := v.DB.Model(&model.Victim{}).Where("id = ? AND status = ?", id, expectedStatus).Updates(data)
	target := fmt.Sprintf("id=%d,status=%s", id, expectedStatus)
	if res.Error != nil {
		log.Logger.Warningf("Failed to update Victim: %s (target=%s)", res.Error, target)
		return model.FailRetVal(i18n.Model.UpdateError, model.Name(model.Victim{}), target, res.Error)
	}
	if res.RowsAffected == 0 {
		return model.FailRetVal(i18n.Model.Victim.NotStartable, model.Name(model.Victim{}), target, nil).
			WithAttrs(map[string]any{"ExpectedStatus": expectedStatus})
	}
	return model.SuccessRetVal()
}

func (v *VictimRepo) HasAliveVictim(teamID, challengeID uint) (model.Victim, model.RetVal) {
	options := GetOptions{Conditions: map[string]any{
		"kind":         model.VictimKindTarget,
		"team_id":      nil,
		"challenge_id": challengeID,
	}}
	if teamID > 0 {
		options.Conditions["team_id"] = teamID
	}
	return v.Get(options)
}

// GetRangeTestVictim 返回管理员在靶场题上的测试实例。
// 测试实例有归属人且没有队伍,池中实例两者都没有。
func (v *VictimRepo) GetRangeTestVictim(userID, challengeID uint, statuses []string) (model.Victim, model.RetVal) {
	conditions := map[string]any{
		"kind":         model.VictimKindRange,
		"challenge_id": challengeID,
		"user_id":      userID,
		"team_id":      nil,
	}
	if len(statuses) > 0 {
		conditions["status"] = statuses
	}
	return v.Get(GetOptions{Conditions: conditions, Preloads: map[string]GetOptions{"Pods": {}}})
}

// ListRanges 列出靶场实例,状态为空时列出全部。
func (v *VictimRepo) ListRanges(challengeID uint, statuses []string) ([]model.Victim, model.RetVal) {
	conditions := map[string]any{"kind": model.VictimKindRange}
	if challengeID > 0 {
		conditions["challenge_id"] = challengeID
	}
	if len(statuses) > 0 {
		conditions["status"] = statuses
	}
	victims, _, ret := v.List(-1, -1, GetOptions{
		Conditions: conditions,
		Sort:       []string{"id ASC"},
		Preloads:   map[string]GetOptions{"Team": {}},
	})
	return victims, ret
}

// LeaseRange 把池中的实例租给队伍。
// 只有仍未租出的实例能被领取,条件更新保证一个实例同时只属于一个队伍。
func (v *VictimRepo) LeaseRange(id uint, teamID uint, expireAt time.Time) model.RetVal {
	res := v.DB.Model(&model.Victim{}).
		Where("id = ? AND kind = ? AND team_id IS NULL AND status = ?", id, model.VictimKindRange, model.RunningVictimStatus).
		Updates(map[string]any{
			"team_id":         teamID,
			"lease_expire_at": expireAt,
		})
	target := fmt.Sprintf("id=%d,team_id=%d", id, teamID)
	if res.Error != nil {
		log.Logger.Warningf("Failed to lease range victim: %s (target=%s)", res.Error, target)
		return model.FailRetVal(i18n.Model.UpdateError, model.Name(model.Victim{}), target, res.Error)
	}
	if res.RowsAffected == 0 {
		return model.FailRetVal(i18n.Model.Victim.NotStartable, model.Name(model.Victim{}), target, nil)
	}
	return model.SuccessRetVal()
}

func (v *VictimRepo) Delete(idL ...uint) model.RetVal {
	if len(idL) == 0 {
		return model.SuccessRetVal()
	}
	victimL, ret := v.FindAll(GetOptions{
		Conditions: map[string]any{"id": idL},
	})
	if !ret.OK {
		if ret.Msg != i18n.Model.NotFound && ret.Msg != i18n.Model.Victim.NotFound {
			return ret
		}
		return model.SuccessRetVal()
	}
	if ret = InitPodRepo(v.DB).DeleteByVictimID(idL...); !ret.OK {
		return ret
	}
	for _, victim := range victimL {
		if ret = v.Update(victim.ID, UpdateVictimOptions{Status: new(model.StoppedVictimStatus)}); !ret.OK {
			return ret
		}
	}
	if res := v.DB.Model(&model.Victim{}).Where("id IN ?", idL).Delete(&model.Victim{}); res.Error != nil {
		target := fmt.Sprintf("id=%v", idL)
		log.Logger.Warningf("Failed to delete Victim: %s (target=%s)", res.Error, target)
		return model.FailRetVal(i18n.Model.Victim.DeleteError, model.Name(model.Victim{}), target, res.Error)
	}
	return model.SuccessRetVal()
}

func (v *VictimRepo) DeleteByChallengeID(challengeIDL ...uint) model.RetVal {
	return v.DeleteByFieldID("challenge_id", challengeIDL...)
}

func (v *VictimRepo) DeleteByContestID(contestIDL ...uint) model.RetVal {
	return v.DeleteByFieldID("contest_id", contestIDL...)
}
