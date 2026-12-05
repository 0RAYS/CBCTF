package migration

import (
	"os"
	"testing"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"

	"CBCTF/internal/model"
)

// settingsRenameDB 在事务内建立设置与迁移记录的临时表。
func settingsRenameDB(t *testing.T) *gorm.DB {
	t.Helper()
	dsn := os.Getenv("CBCTF_TEST_POSTGRES_DSN")
	if dsn == "" {
		t.Skip("CBCTF_TEST_POSTGRES_DSN is not set")
	}
	database, err := gorm.Open(postgres.Open(dsn), &gorm.Config{})
	if err != nil {
		t.Fatal(err)
	}
	pool, err := database.DB()
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = pool.Close() })
	tx := database.Begin()
	if tx.Error != nil {
		t.Fatal(tx.Error)
	}
	t.Cleanup(func() { _ = tx.Rollback() })
	for _, ddl := range []string{
		`CREATE TEMP TABLE settings (id bigserial PRIMARY KEY, key text, value jsonb, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz, version bigint)`,
		`CREATE TEMP TABLE cbctf_migrations (version text PRIMARY KEY, name text, applied_at timestamptz)`,
	} {
		if err = tx.Exec(ddl).Error; err != nil {
			t.Fatal(err)
		}
	}
	return tx
}

func TestRenameToSemanticNamesKeepsTheUploadLimits(t *testing.T) {
	tx := settingsRenameDB(t)
	limits := map[string]int{
		"gin.upload.picture":   16,
		"gin.upload.challenge": 32,
		"gin.upload.writeup":   64,
	}
	for key, limit := range limits {
		if err := tx.Create(&model.Setting{Key: key, Value: model.SettingValue{V: limit}}).Error; err != nil {
			t.Fatal(err)
		}
	}

	if err := renameToSemanticNames(tx); err != nil {
		t.Fatal(err)
	}

	for key, limit := range limits {
		renamed := key + "_mib"
		var setting model.Setting
		if err := tx.Where("key = ?", renamed).First(&setting).Error; err != nil {
			t.Fatalf("the setting %s is missing: %v", renamed, err)
		}
		value, err := settingIntValue(setting)
		if err != nil {
			t.Fatal(err)
		}
		if value != int64(limit) {
			t.Fatalf("%s = %d, want %d", renamed, value, limit)
		}
	}
}
