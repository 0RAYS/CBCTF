package db

import (
	"fmt"
	"time"

	"gorm.io/gorm"

	"CBCTF/internal/i18n"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
)

type TeamRepo struct {
	BaseRepo[model.Team]
}

type UpdateTeamOptions struct {
	Name        *string
	Description *string
	Captcha     *string
	Picture     *model.FileURL
	Banned      *bool
	Hidden      *bool
	CaptainID   *uint
	Score       *float64
	Rank        *int
	Last        *time.Time
}

func (u UpdateTeamOptions) Convert2Map() map[string]any {
	options := make(map[string]any)
	if u.Name != nil {
		options["name"] = *u.Name
	}
	if u.Description != nil {
		options["description"] = *u.Description
	}
	if u.Captcha != nil {
		options["captcha"] = *u.Captcha
	}
	if u.Picture != nil {
		options["picture"] = *u.Picture
	}
	if u.Banned != nil {
		options["banned"] = *u.Banned
	}
	if u.Hidden != nil {
		options["hidden"] = *u.Hidden
	}
	if u.CaptainID != nil {
		options["captain_id"] = *u.CaptainID
	}
	if u.Score != nil {
		options["score"] = *u.Score
	}
	if u.Rank != nil {
		options["rank"] = *u.Rank
	}
	if u.Last != nil {
		options["last"] = *u.Last
	}
	return options
}

func InitTeamRepo(tx *gorm.DB) *TeamRepo {
	return &TeamRepo{
		DB: tx,
	}
}

func (t *TeamRepo) IsInTeam(teamID uint, userID uint) bool {
	var exists bool
	res := t.DB.Raw(`
		SELECT EXISTS (
			SELECT 1
			FROM user_teams
			WHERE team_id = ? AND user_id = ?
		)
	`, teamID, userID).Scan(&exists)
	return res.Error == nil && exists
}

func (t *TeamRepo) IsInContest(contestID uint, userID uint) bool {
	var exists bool
	res := t.DB.Raw(`
		SELECT EXISTS (
			SELECT 1
			FROM user_contests
			WHERE contest_id = ? AND user_id = ?
		)
	`, contestID, userID).Scan(&exists)
	return res.Error == nil && exists
}

func (t *TeamRepo) GetByName(contestID uint, name string, optionsL ...GetOptions) (model.Team, model.RetVal) {
	var options GetOptions
	if len(optionsL) > 0 {
		options = optionsL[0]
	}
	if options.Conditions == nil {
		options.Conditions = make(map[string]any)
	}
	options.Conditions["contest_id"] = contestID
	options.Conditions["name"] = name
	return t.Get(options)
}

func (t *TeamRepo) GetBy2ID(userID, contestID uint) (model.Team, model.RetVal) {
	var team model.Team
	res := t.DB.Table("teams").Select("teams.*").
		Joins("INNER JOIN user_teams ON user_teams.team_id = teams.id").
		Joins("INNER JOIN users ON user_teams.user_id = users.id AND users.deleted_at IS NULL").
		Joins("INNER JOIN contests ON teams.contest_id = contests.id AND contests.deleted_at IS NULL").
		Where("user_teams.user_id = ? AND teams.contest_id = ? AND teams.deleted_at IS NULL", userID, contestID).
		Limit(1).Scan(&team)
	target := fmt.Sprintf("contest_id=%d,user_id=%d", contestID, userID)
	if res.Error != nil {
		log.Logger.Warningf("Failed to get Team: %s (target=%s)", res.Error, target)
		return model.Team{}, model.FailRetVal(i18n.Model.Team.GetError, "Team", target, res.Error)
	}
	if res.RowsAffected == 0 {
		return model.Team{}, model.FailRetVal(i18n.Model.Team.NotFound, "Team", target, nil)
	}
	return team, model.SuccessRetVal()
}

func (t *TeamRepo) GetUserTeamMap(contestID uint, userIDL ...uint) (map[uint]uint, model.RetVal) {
	result := make(map[uint]uint)
	if contestID == 0 || len(userIDL) == 0 {
		return result, model.SuccessRetVal()
	}

	type row struct {
		UserID uint
		TeamID uint
	}

	var rows []row
	res := t.DB.Table("user_teams").
		Select("user_teams.user_id, user_teams.team_id").
		Joins("INNER JOIN teams ON teams.id = user_teams.team_id AND teams.deleted_at IS NULL").
		Where("teams.contest_id = ? AND user_teams.user_id IN ?", contestID, userIDL).
		Scan(&rows)
	target := fmt.Sprintf("contest_id=%d,user_id=%v", contestID, userIDL)
	if res.Error != nil {
		log.Logger.Warningf("Failed to get user team map: %s (target=%s)", res.Error, target)
		return nil, model.FailRetVal(i18n.Model.Team.GetError, "Team", target, res.Error)
	}

	for _, row := range rows {
		result[row.UserID] = row.TeamID
	}
	return result, model.SuccessRetVal()
}

func (t *TeamRepo) CountUsers(teamID uint) (int64, model.RetVal) {
	var count int64
	res := t.DB.Model(&model.UserTeam{}).Where("team_id = ?", teamID).Count(&count)
	target := fmt.Sprintf("team_id=%d", teamID)
	if res.Error != nil {
		log.Logger.Warningf("Failed to count team users: %s (target=%s)", res.Error, target)
		return 0, model.FailRetVal(i18n.Model.Team.GetError, "Team", target, res.Error)
	}
	return count, model.SuccessRetVal()
}

func (t *TeamRepo) CountUsersMap(teamIDL ...uint) (map[uint]int64, model.RetVal) {
	result := make(map[uint]int64)
	if len(teamIDL) == 0 {
		return result, model.SuccessRetVal()
	}

	type row struct {
		TeamID uint
		Count  int64
	}

	rows := make([]row, 0)
	res := t.DB.Model(&model.UserTeam{}).
		Select("team_id, COUNT(*) AS count").
		Where("team_id IN ?", teamIDL).
		Group("team_id").
		Scan(&rows)
	target := fmt.Sprintf("team_id=%v", teamIDL)
	if res.Error != nil {
		log.Logger.Warningf("Failed to count team users: %s (target=%s)", res.Error, target)
		return nil, model.FailRetVal(i18n.Model.Team.GetError, "Team", target, res.Error)
	}
	for _, item := range rows {
		result[item.TeamID] = item.Count
	}
	return result, model.SuccessRetVal()
}

func (t *TeamRepo) DeleteByContestID(contestIDL ...uint) model.RetVal {
	return t.cascadeDeleteByField(t.Delete, "contest_id", contestIDL...)
}

func (t *TeamRepo) Delete(idL ...uint) model.RetVal {
	if len(idL) == 0 {
		return model.SuccessRetVal()
	}
	if ret := DeleteUserContestByTeamID(t.DB, idL...); !ret.OK {
		return ret
	}
	if ret := DeleteUserTeamByTeamID(t.DB, idL...); !ret.OK {
		return ret
	}
	if ret := InitSubmissionRepo(t.DB).DeleteByTeamID(idL...); !ret.OK {
		return ret
	}
	if ret := InitTeamFlagRepo(t.DB).DeleteByTeamID(idL...); !ret.OK {
		return ret
	}
	if ret := InitScoreAdjustmentRepo(t.DB).DeleteByTeamID(idL...); !ret.OK {
		return ret
	}
	if res := t.DB.Model(&model.Team{}).Where("id IN ?", idL).Delete(&model.Team{}); res.Error != nil {
		target := fmt.Sprintf("id=%v", idL)
		log.Logger.Errorf("Failed to delete Team: %s (target=%s)", res.Error, target)
		return model.FailRetVal(i18n.Model.Team.DeleteError, "Team", target, res.Error)
	}
	return model.SuccessRetVal()
}
