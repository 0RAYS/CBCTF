package i18n

type Challenge struct {
	InvalidType string
	EmptyImage  string
	GetError    string
	DeleteError string
	NotFound    string
}

type ChallengeFlag struct {
	InvalidType string
	GetError    string
	DeleteError string
	NotFound    string
}

type CronJob struct {
	GetError string
}

type Cheat struct {
	InvalidType string
	CreateError string
	NotFound    string
	DeleteError string
}

type Contest struct {
	CaptchaWrong      string
	DuplicateMember   string
	IsComing          string
	IsRunning         string
	IsPaused          string
	IsOver            string
	NotRunning        string
	LeaderboardHidden string
	GetError          string
	DeleteError       string
	NotFound          string
}

type Docker struct {
	InvalidComposeYaml string
	DeleteError        string
}

type Email struct {
	InvalidVerifyToken string
	CreateError        string
}

type File struct {
	NotAllowed     string
	ReadPcapError  string
	CreateDirError string
	CreateError    string
	DeleteError    string
	NotFound       string
	InvalidPicture string
}

type Generator struct {
	NotAvailable string
	NotStoppable string
	DeleteError  string
	UpdateError  string
}

type Group struct {
	CannotUpdateDefault string
	CannotDeleteDefault string
	GetError            string
	DeleteError         string
}

type Notice struct {
	InvalidType string
	NotFound    string
	DeleteError string
}

type Oauth struct {
	MissingIDClaim string
}

type Permission struct {
	GetError string
	NotFound string
}

type Pod struct {
	CreateError string
	DeleteError string
}

type Request struct {
	CreateError string
	GetError    string
}

type Role struct {
	CannotUpdateDefault string
	CannotDeleteDefault string
	GetError            string
	DeleteError         string
	NoFallbackRole      string
}

type RolePermission struct {
	CreateError string
	DeleteError string
}

type RouteRateLimit struct {
	UnknownRoute string
}

type Setting struct {
	InvalidType string
	DeadLock    string
	UpdateError string
}

type ScoreAdjustment struct {
	GetError string
}

type Submission struct {
	NotAllowed  string
	GetError    string
	DeleteError string
}

type ModelTask struct {
	CreateError string
	GetError    string
}

type Team struct {
	Banned              string
	Full                string
	CaptchaWrong        string
	NotHasMember        string
	CaptainCannotLeave  string
	ScoreInvalid        string
	ScoreReasonRequired string
	GetError            string
	NotFound            string
	DeleteError         string
}

type TeamFlag struct {
	NotMatch      string
	AlreadySolved string
	CreateError   string
	GetError      string
	DeleteError   string
	NotFound      string
}

type Traffic struct {
	GetError string
}

type TrafficArchive struct {
	CreateError string
}

type User struct {
	WeakPassword           string
	PasswordTooLong        string
	SamePassword           string
	PasswordWrong          string
	NamePasswordWrong      string
	CaptchaRequired        string
	CaptchaWrong           string
	UnverifiedEmail        string
	AlreadyVerified        string
	InContest              string
	NotAllowedRegister     string
	GetError               string
	DeleteError            string
	InvalidResetToken      string
	ResetPasswordEmailSent string
}

type UserContest struct {
	CreateError string
	DeleteError string
}

type UserGroup struct {
	GetError    string
	CreateError string
	DeleteError string
}

type UserTeam struct {
	CreateError string
	DeleteError string
}

type Victim struct {
	Limited       string
	HasMuchTime   string
	NotStoppable  string
	NotFound      string
	CreateError   string
	UpdateError   string
	DeleteError   string
	NotStartable  string
	NotExtendable string
}

type Webhook struct {
	InvalidMethod    string
	NotAllowedTarget string
}

type WebhookHistory struct {
	CreateError string
}

var Model = struct {
	DuplicateKeyValue string
	NotUniqueKey      string
	DeadLock          string
	CreateError       string
	GetError          string
	NotFound          string
	UpdateError       string
	DeleteError       string
	Challenge         Challenge
	ChallengeFlag     ChallengeFlag
	Cheat             Cheat
	Contest           Contest
	CronJob           CronJob
	Docker            Docker
	Email             Email
	File              File
	Generator         Generator
	Group             Group
	Notice            Notice
	Oauth             Oauth
	Permission        Permission
	Pod               Pod
	Request           Request
	Role              Role
	RolePermission    RolePermission
	RouteRateLimit    RouteRateLimit
	ScoreAdjustment   ScoreAdjustment
	Setting           Setting
	Submission        Submission
	Task              ModelTask
	Team              Team
	TeamFlag          TeamFlag
	Traffic           Traffic
	TrafficArchive    TrafficArchive
	User              User
	UserContest       UserContest
	UserGroup         UserGroup
	UserTeam          UserTeam
	Victim            Victim
	Webhook           Webhook
	WebhookHistory    WebhookHistory
}{
	DuplicateKeyValue: "model.duplicateKeyValue",
	NotUniqueKey:      "model.notUniqueKey",
	DeadLock:          "model.deadLock",
	CreateError:       "model.createError",
	GetError:          "model.getError",
	NotFound:          "model.notFound",
	UpdateError:       "model.updateError",
	DeleteError:       "model.deleteError",
	Challenge: Challenge{
		InvalidType: "model.challenge.invalidType",
		EmptyImage:  "model.challenge.emptyImage",
		GetError:    "model.challenge.getError",
		DeleteError: "model.challenge.deleteError",
		NotFound:    "model.challenge.notFound",
	},
	ChallengeFlag: ChallengeFlag{
		InvalidType: "model.challengeFlag.invalidType",
		GetError:    "model.challengeFlag.getError",
		DeleteError: "model.challengeFlag.deleteError",
		NotFound:    "model.challengeFlag.notFound",
	},
	CronJob: CronJob{
		GetError: "model.cronJob.getError",
	},
	Cheat: Cheat{
		InvalidType: "model.cheat.invalidType",
		CreateError: "model.cheat.createError",
		NotFound:    "model.cheat.notFound",
		DeleteError: "model.cheat.deleteError",
	},
	Contest: Contest{
		CaptchaWrong:      "model.contest.captchaWrong",
		DuplicateMember:   "model.contest.duplicateMember",
		IsComing:          "model.contest.isComing",
		IsRunning:         "model.contest.isRunning",
		IsPaused:          "model.contest.isPaused",
		IsOver:            "model.contest.isOver",
		NotRunning:        "model.contest.notRunning",
		LeaderboardHidden: "model.contest.leaderboardHidden",
		GetError:          "model.contest.getError",
		DeleteError:       "model.contest.deleteError",
		NotFound:          "model.contest.notFound",
	},
	Docker: Docker{
		InvalidComposeYaml: "model.docker.invalidComposeYaml",
		DeleteError:        "model.docker.deleteError",
	},
	Email: Email{
		InvalidVerifyToken: "model.email.invalidVerifyToken",
		CreateError:        "model.email.createError",
	},
	File: File{
		NotAllowed:     "model.file.notAllowed",
		ReadPcapError:  "model.file.readPcapError",
		CreateDirError: "model.file.createDirError",
		CreateError:    "model.file.createError",
		DeleteError:    "model.file.deleteError",
		NotFound:       "model.file.notFound",
		InvalidPicture: "model.file.invalidPicture",
	},
	Generator: Generator{
		NotAvailable: "model.generator.notAvailable",
		NotStoppable: "model.generator.notStoppable",
		DeleteError:  "model.generator.deleteError",
		UpdateError:  "model.generator.updateError",
	},
	Group: Group{
		CannotUpdateDefault: "model.group.cannotUpdateDefault",
		CannotDeleteDefault: "model.group.cannotDeleteDefault",
		GetError:            "model.group.getError",
		DeleteError:         "model.group.deleteError",
	},
	Notice: Notice{
		InvalidType: "model.notice.invalidType",
		NotFound:    "model.notice.notFound",
		DeleteError: "model.notice.deleteError",
	},
	Oauth: Oauth{
		MissingIDClaim: "model.oauth.missingIDClaim",
	},
	Permission: Permission{
		GetError: "model.permission.getError",
		NotFound: "model.permission.notFound",
	},
	Pod: Pod{
		CreateError: "model.pod.createError",
		DeleteError: "model.pod.deleteError",
	},
	Request: Request{
		CreateError: "model.request.createError",
		GetError:    "model.request.getError",
	},
	Role: Role{
		CannotUpdateDefault: "model.role.cannotUpdateDefault",
		CannotDeleteDefault: "model.role.cannotDeleteDefault",
		GetError:            "model.role.getError",
		DeleteError:         "model.role.deleteError",
		NoFallbackRole:      "model.role.noFallbackRole",
	},
	RolePermission: RolePermission{
		CreateError: "model.rolePermission.createError",
		DeleteError: "model.rolePermission.deleteError",
	},
	RouteRateLimit: RouteRateLimit{
		UnknownRoute: "model.routeRateLimit.unknownRoute",
	},
	ScoreAdjustment: ScoreAdjustment{
		GetError: "model.scoreAdjustment.getError",
	},
	Setting: Setting{
		InvalidType: "model.setting.invalidType",
		DeadLock:    "model.setting.deadLock",
		UpdateError: "model.setting.updateError",
	},
	Submission: Submission{
		NotAllowed:  "model.submission.notAllowed",
		GetError:    "model.submission.getError",
		DeleteError: "model.submission.deleteError",
	},
	Task: ModelTask{
		CreateError: "model.task.createError",
		GetError:    "model.task.getError",
	},
	Team: Team{
		Banned:              "model.team.banned",
		Full:                "model.team.full",
		CaptchaWrong:        "model.team.captchaWrong",
		NotHasMember:        "model.team.notHasMember",
		CaptainCannotLeave:  "model.team.captainCannotLeave",
		ScoreInvalid:        "model.team.scoreInvalid",
		ScoreReasonRequired: "model.team.scoreReasonRequired",
		GetError:            "model.team.getError",
		NotFound:            "model.team.notFound",
		DeleteError:         "model.team.deleteError",
	},
	TeamFlag: TeamFlag{
		NotMatch:      "model.teamFlag.notMatch",
		AlreadySolved: "model.teamFlag.alreadySolved",
		CreateError:   "model.teamFlag.createError",
		GetError:      "model.teamFlag.getError",
		DeleteError:   "model.teamFlag.deleteError",
		NotFound:      "model.teamFlag.notFound",
	},
	Traffic: Traffic{
		GetError: "model.traffic.getError",
	},
	TrafficArchive: TrafficArchive{
		CreateError: "model.trafficArchive.createError",
	},
	User: User{
		WeakPassword:           "model.user.weakPassword",
		PasswordTooLong:        "model.user.passwordTooLong",
		SamePassword:           "model.user.samePassword",
		PasswordWrong:          "model.user.passwordWrong",
		NamePasswordWrong:      "model.user.namePasswordWrong",
		CaptchaRequired:        "model.user.captchaRequired",
		CaptchaWrong:           "model.user.captchaWrong",
		UnverifiedEmail:        "model.user.unverifiedEmail",
		AlreadyVerified:        "model.user.alreadyVerified",
		InContest:              "model.user.inContest",
		NotAllowedRegister:     "model.user.notAllowedRegister",
		GetError:               "model.user.getError",
		DeleteError:            "model.user.deleteError",
		InvalidResetToken:      "model.user.invalidResetToken",
		ResetPasswordEmailSent: "model.user.resetPasswordEmailSent",
	},
	UserContest: UserContest{
		CreateError: "model.userContest.createError",
		DeleteError: "model.userContest.deleteError",
	},
	UserGroup: UserGroup{
		GetError:    "model.userGroup.getError",
		CreateError: "model.userGroup.createError",
		DeleteError: "model.userGroup.deleteError",
	},
	UserTeam: UserTeam{
		CreateError: "model.userTeam.createError",
		DeleteError: "model.userTeam.deleteError",
	},
	Victim: Victim{
		Limited:       "model.victim.limited",
		HasMuchTime:   "model.victim.hasMuchTime",
		NotStoppable:  "model.victim.notStoppable",
		NotFound:      "model.victim.notFound",
		CreateError:   "model.victim.createError",
		UpdateError:   "model.victim.updateError",
		DeleteError:   "model.victim.deleteError",
		NotStartable:  "model.victim.notStartable",
		NotExtendable: "model.victim.notExtendable",
	},
	Webhook: Webhook{
		InvalidMethod:    "model.webhook.invalidMethod",
		NotAllowedTarget: "model.webhook.notAllowedTarget",
	},
	WebhookHistory: WebhookHistory{
		CreateError: "model.webhookHistory.createError",
	},
}
