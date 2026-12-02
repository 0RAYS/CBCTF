package model

const (
	SkipEventType = "skip"

	LoginEventType      = "login"
	LogoutEventType     = "logout"
	RegisterEventType   = "register"
	OauthLoginEventType = "oauth_login"

	CreateUserEventType = "create_user"
	UpdateUserEventType = "update_user"
	DeleteUserEventType = "delete_user"

	CreateContestEventType = "create_contest"
	UpdateContestEventType = "update_contest"
	DeleteContestEventType = "delete_contest"

	UpdateContestPauseEventType = "update_contest_pause"

	UpdateContestLeaderboardEventType = "update_contest_leaderboard"

	CreateChallengeEventType     = "create_challenge"
	UpdateChallengeEventType     = "update_challenge"
	DeleteChallengeEventType     = "delete_challenge"
	UploadChallengeFileEventType = "upload_challenge_file"
	CopyChallengeEventType       = "copy_challenge"

	ResetChallengeSolvesEventType = "reset_challenge_solves"

	UpdateChallengeFlagEventType = "update_challenge_flag"

	UpdateCheatEventType      = "update_cheat"
	DeleteCheatEventType      = "delete_cheat"
	DeleteAllCheatEventType   = "delete_all_cheat"
	ManualCheckCheatEventType = "manual_check_cheat"

	CreateNoticeEventType = "create_notice"
	UpdateNoticeEventType = "update_notice"
	DeleteNoticeEventType = "delete_notice"

	CreateOauthEventType = "create_oauth"
	UpdateOauthEventType = "update_oauth"
	DeleteOauthEventType = "delete_oauth"

	CreateSmtpEventType = "create_smtp"
	UpdateSmtpEventType = "update_smtp"
	DeleteSmtpEventType = "delete_smtp"

	UpdateCronJobEventType = "update_cronjob"
	RunCronJobEventType    = "run_cronjob"

	UpdateRouteRateLimitEventType       = "update_route_rate_limit"
	ResetRouteRateLimitEventType        = "reset_route_rate_limit"
	UpdateGlobalRouteRateLimitEventType = "update_global_route_rate_limit"
	ResetGlobalRouteRateLimitEventType  = "reset_global_route_rate_limit"

	CreateWebhookEventType = "create_webhook"
	UpdateWebhookEventType = "update_webhook"
	DeleteWebhookEventType = "delete_webhook"

	UpdateBrandingEventType  = "update_branding"
	UpdateSettingEventType   = "update_setting"
	UploadGeoCityDBEventType = "upload_geocity_db"
	RestartSystemEventType   = "restart_system"

	ActivateEmailEventType = "activate_email"
	VerifyEmailEventType   = "verify_email"

	UploadPictureEventType = "upload_picture"

	JoinTeamEventType   = "join_team"
	CreateTeamEventType = "create_team"
	UpdateTeamEventType = "update_team"
	DeleteTeamEventType = "delete_team"
	LeaveTeamEventType  = "leave_team"
	KickMemberEventType = "kick_member"

	UpdateTeamScoreEventType = "update_team_score"

	InitChallengeEventType      = "init_challenge"
	ResetChallengeEventType     = "reset_challenge"
	DownloadAttachmentEventType = "download_attachment"
	PullImageEventType          = "pull_image"
	DetectImageEventType        = "detect_image"
	StartVictimEventType        = "start_victim"
	ExtendVictimEventType       = "extend_victim"
	StopVictimEventType         = "stop_victim"
	DownloadTrafficEventType    = "download_traffic"
	ReadFlagEventType           = "read_flag"
	SubmitFlagEventType         = "submit_flag"

	StartGeneratorEventType = "start_generator"
	StopGeneratorEventType  = "stop_generator"

	UploadWriteupEventType   = "upload_writeup"
	DownloadWriteupEventType = "download_writeup"

	DownloadFileEventType = "download_file"
	DeleteFileEventType   = "delete_file"

	CreateRoleEventType = "create_role"
	UpdateRoleEventType = "update_role"
	DeleteRoleEventType = "delete_role"

	CreateGroupEventType = "create_group"
	UpdateGroupEventType = "update_group"
	DeleteGroupEventType = "delete_group"

	UpdatePermissionEventType = "update_permission"
	AssignPermissionEventType = "assign_permission"
	RevokePermissionEventType = "revoke_permission"

	AssignUserGroupEventType = "assign_user_group"
	RemoveUserGroupEventType = "remove_user_group"
)

var EventTypes = []string{
	LoginEventType, LogoutEventType, RegisterEventType, OauthLoginEventType,
	CreateUserEventType, UpdateUserEventType, DeleteUserEventType,
	CreateContestEventType, UpdateContestEventType, DeleteContestEventType, UpdateContestPauseEventType,
	UpdateContestLeaderboardEventType,
	CreateChallengeEventType, UpdateChallengeEventType, DeleteChallengeEventType, UploadChallengeFileEventType, CopyChallengeEventType,
	ResetChallengeSolvesEventType,
	UpdateChallengeFlagEventType,
	UpdateCheatEventType, DeleteCheatEventType, DeleteAllCheatEventType, ManualCheckCheatEventType,
	CreateNoticeEventType, UpdateNoticeEventType, DeleteNoticeEventType,
	CreateOauthEventType, UpdateOauthEventType, DeleteOauthEventType,
	CreateSmtpEventType, UpdateSmtpEventType, DeleteSmtpEventType,
	UpdateCronJobEventType, RunCronJobEventType,
	UpdateRouteRateLimitEventType, ResetRouteRateLimitEventType,
	UpdateGlobalRouteRateLimitEventType, ResetGlobalRouteRateLimitEventType,
	CreateWebhookEventType, UpdateWebhookEventType, DeleteWebhookEventType,
	UpdateBrandingEventType,
	UpdateSettingEventType, UploadGeoCityDBEventType, RestartSystemEventType,
	ActivateEmailEventType, VerifyEmailEventType,
	UploadPictureEventType,
	JoinTeamEventType, CreateTeamEventType, UpdateTeamEventType, DeleteTeamEventType,
	LeaveTeamEventType, KickMemberEventType, UpdateTeamScoreEventType,
	InitChallengeEventType, ResetChallengeEventType,
	DownloadAttachmentEventType, PullImageEventType, DetectImageEventType, StartVictimEventType, ExtendVictimEventType, StopVictimEventType,
	DownloadTrafficEventType,
	ReadFlagEventType, SubmitFlagEventType,
	StartGeneratorEventType, StopGeneratorEventType,
	UploadWriteupEventType, DownloadWriteupEventType,
	DownloadFileEventType, DeleteFileEventType,
	CreateRoleEventType, UpdateRoleEventType, DeleteRoleEventType,
	CreateGroupEventType, UpdateGroupEventType, DeleteGroupEventType,
	UpdatePermissionEventType, AssignPermissionEventType, RevokePermissionEventType,
	AssignUserGroupEventType, RemoveUserGroupEventType,
}

type Event struct {
	Models  map[string]uint `gorm:"serializer:json;type:jsonb;default:'{}'" json:"models"`
	Type    string          `json:"type"`
	IP      string          `json:"ip"`
	Success bool            `json:"success"`
	BaseModel
}
