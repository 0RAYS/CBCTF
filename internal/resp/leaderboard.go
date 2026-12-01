package resp

import (
	"github.com/gin-gonic/gin"

	"CBCTF/internal/model"
	"CBCTF/internal/view"
)

func GetSolvedStateViewResp(states []view.LeaderboardSolvedStateView) []gin.H {
	data := make([]gin.H, 0, len(states))
	for _, state := range states {
		data = append(data, gin.H{
			"category": state.Category,
			"solved":   state.Solved,
			"all":      state.All,
		})
	}
	return data
}

// teamFields 排行榜各视图共用的队伍字段。
func teamFields(team model.Team) gin.H {
	return gin.H{
		"id":          team.ID,
		"name":        team.Name,
		"description": team.Description,
		"score":       team.Score,
		"picture":     team.Picture,
		"last":        team.Last,
		"rank":        team.Rank,
		"hidden":      team.Hidden,
	}
}

func GetTeamRankingResp(teamView view.TeamRankingView, isAdmin bool) gin.H {
	team := teamView.Team
	data := teamFields(team)
	data["captain_id"] = team.CaptainID
	data["solved"] = GetSolvedStateViewResp(teamView.Solved)
	if isAdmin {
		data["captcha"] = team.Captcha
	}
	return data
}

// GetUserRankingResp 用户总分榜中的一行。
func GetUserRankingResp(userView view.UserRankingView) gin.H {
	user := userView.User
	return gin.H{
		"id":      user.ID,
		"name":    user.Name,
		"picture": user.Picture,
		"score":   user.Score,
		"solved":  user.Solved,
		"rank":    userView.Rank,
		"hidden":  user.Hidden,
	}
}

func GetLeaderboardMatrixResp(teams []view.LeaderboardMatrixTeamView) []gin.H {
	data := make([]gin.H, 0)
	for _, teamView := range teams {
		team := teamView.Team
		solved := make([]gin.H, 0)
		for _, challenge := range teamView.Challenges {
			solved = append(solved, gin.H{
				"id":       challenge.ID,
				"total":    challenge.Total,
				"solved":   challenge.Solved,
				"name":     challenge.Name,
				"category": challenge.Category,
			})
		}
		row := teamFields(team)
		row["users"] = teamView.UserCount
		row["challenges"] = solved
		data = append(data, row)
	}
	return data
}

func GetRankTimelineResp(teams []view.RankTimelineTeamView) []gin.H {
	data := make([]gin.H, 0)
	for _, team := range teams {
		timeline := make([]gin.H, 0)
		for _, point := range team.Timeline {
			timeline = append(timeline, gin.H{
				"time":  point.Time,
				"score": point.Score,
			})
		}
		data = append(data, gin.H{
			"id":       team.ID,
			"name":     team.Name,
			"picture":  team.Picture,
			"rank":     team.Rank,
			"score":    team.Score,
			"timeline": timeline,
		})
	}
	return data
}
