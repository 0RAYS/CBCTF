package db

import (
	"errors"
	"fmt"
	"strings"
	"time"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"

	"CBCTF/internal/config"
	"CBCTF/internal/i18n"
	"CBCTF/internal/log"
	"CBCTF/internal/migration"
	"CBCTF/internal/model"
	"CBCTF/internal/version"
)

var (
	// DB and HTTPDB share the request pool.
	DB     *gorm.DB
	HTTPDB *gorm.DB
	TaskDB *gorm.DB
	// WorkloadLockDB Advisory locks use a separate pool so callbacks can still acquire query connections.
	WorkloadLockDB *gorm.DB
	CronDB         *gorm.DB
)

type Tx = gorm.DB

func WithTransactionDB(root *gorm.DB, fn func(tx *Tx) model.RetVal) model.RetVal {
	if root == nil {
		return model.FailRetVal(i18n.DB.Unavailable, "Database", "", nil)
	}
	var ret model.RetVal
	err := root.Transaction(func(tx *gorm.DB) error {
		ret = fn(tx)
		if !ret.OK {
			return errors.New(ret.Msg)
		}
		return nil
	})
	if err != nil && (ret.OK || ret.Msg == "") {
		log.Logger.Warningf("Failed to execute transaction: %s", err)
		return model.FailRetVal(i18n.Common.UnknownError, "Transaction", "", err)
	}
	return ret
}

func Init() {
	var level log.Level
	switch strings.ToUpper(config.Env.Database.Log.Level) {
	case "INFO":
		level = log.Info
	case "WARNING":
		level = log.Warn
	case "ERROR":
		level = log.Error
	case "SILENT":
		level = log.Silent
	default:
		level = log.Silent
	}
	gormConfig := log.Config{
		SlowThreshold:             slowQueryThreshold(),
		LogLevel:                  level,
		IgnoreRecordNotFoundError: true,
	}

	DB = openPostgresPool("http", config.Env.Database.Postgres.MaxOpenConns, config.Env.Database.Postgres.MaxIdleConns, gormConfig)
	HTTPDB = DB
	TaskDB = openPostgresPool(
		"task",
		backgroundPoolLimit(config.Env.Database.Postgres.MaxOpenConns, 4),
		backgroundPoolLimit(config.Env.Database.Postgres.MaxIdleConns, 4),
		gormConfig,
	)
	WorkloadLockDB = openPostgresPool(
		"workload-lock",
		backgroundPoolLimit(config.Env.Database.Postgres.MaxOpenConns, 4),
		backgroundPoolLimit(config.Env.Database.Postgres.MaxIdleConns, 4),
		gormConfig,
	)
	CronDB = openPostgresPool(
		"cron",
		backgroundPoolLimit(config.Env.Database.Postgres.MaxOpenConns, 10),
		backgroundPoolLimit(config.Env.Database.Postgres.MaxIdleConns, 10),
		gormConfig,
	)

	if err := DB.Exec(`CREATE EXTENSION IF NOT EXISTS pg_trgm`).Error; err != nil {
		log.Logger.Warningf("Failed to ensure pg_trgm extension: %s", err)
	}

	err := DB.AutoMigrate(
		&model.Branding{}, &model.Challenge{}, &model.ChallengeFlag{}, &model.Cheat{}, &model.Victim{}, &model.Pod{},
		&model.Contest{}, &model.CronJob{}, &model.Email{},
		&model.Event{}, &model.File{}, &model.Generator{}, &model.Group{}, &model.Notice{}, &model.Oauth{},
		&model.Permission{}, &model.Request{}, &model.Role{}, &model.RouteRateLimit{}, &model.ScoreAdjustment{}, &model.Setting{}, &model.Smtp{},
		&model.Submission{}, &model.Task{}, &model.Team{}, &model.TeamFlag{}, &model.Traffic{}, &model.User{},
		&model.Webhook{}, &model.WebhookHistory{},
	)
	if err != nil {
		log.Logger.Fatalf("Failed to migrate database: %s", err)
	}
	err = DB.SetupJoinTable(&model.User{}, "Teams", &model.UserTeam{})
	if err != nil {
		log.Logger.Fatalf("Failed to setup join table: %s", err)
	}
	err = DB.SetupJoinTable(&model.User{}, "Contests", &model.UserContest{})
	if err != nil {
		log.Logger.Fatalf("Failed to setup join table: %s", err)
	}
	err = DB.SetupJoinTable(&model.User{}, "Groups", &model.UserGroup{})
	if err != nil {
		log.Logger.Fatalf("Failed to setup join table: %s", err)
	}
	err = DB.SetupJoinTable(&model.Role{}, "Permissions", &model.RolePermission{})
	if err != nil {
		log.Logger.Fatalf("Failed to setup join table: %s", err)
	}
	if err = migration.Apply(DB, version.Version); err != nil {
		log.Logger.Fatalf("Failed to apply the data migrations: %s", err)
	}
	log.Logger.Info("Connected to database")

	if ret := InitSettingRepo(DB).InitSettings(); !ret.OK {
		log.Logger.Fatalf("Failed to init settings: %v", ret)
	}
	if ret := InitBrandingRepo(DB).InitDefault(); !ret.OK {
		log.Logger.Fatalf("Failed to init branding: %v", ret)
	}
	if ret := InitPermissionRepo(DB).InitPermissions(); !ret.OK {
		log.Logger.Fatalf("Failed to init permissions: %v", ret)
	}
	if ret := InitRoleRepo(DB).InitDefaultRoles(); !ret.OK {
		log.Logger.Fatalf("Failed to init default roles: %v", ret)
	}
	if ret := InitGroupRepo(DB).InitDefaultGroups(); !ret.OK {
		log.Logger.Fatalf("Failed to init default groups: %v", ret)
	}
	if ret := InitCronJobRepo(DB).InitCronJob(); !ret.OK {
		log.Logger.Fatalf("Failed to init cron jobs: %v", ret)
	}
	if ret := InitUserRepo(DB).InitAdmin(); !ret.OK {
		log.Logger.Fatalf("Failed to init Admin: %v", ret)
	}
	if ret := InitOauthRepo(DB).RegisterDefault(); !ret.OK {
		log.Logger.Fatalf("Failed to init OAuth providers: %v", ret)
	}
}

func openPostgresPool(name string, maxOpenConns, maxIdleConns int, gormConfig log.Config) *gorm.DB {
	sslMode := "disable"
	if config.Env.Database.Postgres.SSLMode {
		sslMode = "require"
	}
	dsn := fmt.Sprintf(
		"host=%s port=%d user=%s password=%s dbname=%s sslmode=%s connect_timeout=30 TimeZone=Asia/Shanghai",
		config.Env.Database.Postgres.Host,
		config.Env.Database.Postgres.Port,
		config.Env.Database.Postgres.User,
		config.Env.Database.Postgres.Pwd,
		config.Env.Database.Postgres.DB,
		sslMode,
	)
	log.Logger.Infof(
		"Connecting to PostgreSQL database pool %q: %s:%d max_open=%d max_idle=%d",
		name, config.Env.Database.Postgres.Host, config.Env.Database.Postgres.Port, maxOpenConns, maxIdleConns,
	)
	pool, err := gorm.Open(postgres.Open(dsn), &gorm.Config{
		Logger: log.NewGormLogger(gormConfig),
	})
	if err != nil {
		log.Logger.Fatalf("Failed to connect database pool %q: %s", name, err)
	}
	if err = pool.Use(JSONUpdates{}); err != nil {
		log.Logger.Fatalf("Failed to configure JSON serializers for pool %q: %s", name, err)
	}
	sqlDB, err := pool.DB()
	if err != nil {
		log.Logger.Fatalf("Failed to get database pool %q: %s", name, err)
	}
	sqlDB.SetMaxIdleConns(maxIdleConns)
	sqlDB.SetMaxOpenConns(maxOpenConns)
	sqlDB.SetConnMaxIdleTime(time.Hour)
	sqlDB.SetConnMaxLifetime(24 * time.Hour)
	return pool
}

// slowQueryThreshold reads the configured threshold, keeping the default for unset or invalid values.
func slowQueryThreshold() time.Duration {
	threshold, err := time.ParseDuration(config.Env.Database.Log.SlowThreshold)
	if err != nil || threshold <= 0 {
		return 500 * time.Millisecond
	}
	return threshold
}

func backgroundPoolLimit(limit, divisor int) int {
	if limit <= 0 {
		return limit
	}
	return max(1, limit/divisor)
}

func Stop() {
	for name, pool := range map[string]*gorm.DB{
		"workload-lock": WorkloadLockDB,
		"cron":          CronDB,
		"task":          TaskDB,
		"http":          HTTPDB,
	} {
		if pool == nil {
			continue
		}
		sqlDB, err := pool.DB()
		if err != nil {
			log.Logger.Warningf("Failed to stop PostgreSQL pool %q: %s", name, err)
			continue
		}
		if err = sqlDB.Close(); err != nil {
			log.Logger.Warningf("Failed to stop PostgreSQL pool %q: %s", name, err)
		}
	}
}
