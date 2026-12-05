package service

import (
	"strings"
	"testing"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"

	"CBCTF/internal/dto"
	"CBCTF/internal/model"
)

// dryRunDB 返回只生成 SQL、不连接数据库的会话，查询形状可以被断言。
func dryRunDB(t *testing.T) *gorm.DB {
	t.Helper()
	tx, err := gorm.Open(postgres.Open("host=127.0.0.1 user=test dbname=test"), &gorm.Config{
		DryRun: true, DisableAutomaticPing: true, Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatal(err)
	}
	pool, err := tx.DB()
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = pool.Close() })
	return tx
}

// captureSQL 记录会话上每条查询生成的 SQL。
func captureSQL(t *testing.T, tx *gorm.DB) *[]string {
	t.Helper()
	statements := make([]string, 0)
	if err := tx.Callback().Query().After("gorm:query").Register("capture_"+t.Name(), func(db *gorm.DB) {
		statements = append(statements, db.Statement.SQL.String())
	}); err != nil {
		t.Fatal(err)
	}
	return &statements
}

func TestVictimRunningCountFollowsTheDeletedFilter(t *testing.T) {
	tx := dryRunDB(t)
	statements := captureSQL(t, tx)
	if _, _, _, ret := GetVictims(tx, model.Contest{}, dto.GetVictimsForm{Deleted: true}); !ret.OK {
		t.Fatal(ret)
	}
	counted := ""
	for _, statement := range *statements {
		if strings.HasPrefix(statement, `SELECT count(*) FROM "victims" WHERE "victims"."status"`) {
			counted = statement
		}
	}
	if counted == "" {
		t.Fatalf("no running count query in %q", *statements)
	}
	if strings.Contains(counted, "deleted_at") {
		t.Fatalf("the running count must follow the deleted filter of the list: %s", counted)
	}
}

func TestVictimRunningCountExcludesDeletedByDefault(t *testing.T) {
	tx := dryRunDB(t)
	statements := captureSQL(t, tx)
	if _, _, _, ret := GetVictims(tx, model.Contest{}, dto.GetVictimsForm{}); !ret.OK {
		t.Fatal(ret)
	}
	counted := ""
	for _, statement := range *statements {
		if strings.HasPrefix(statement, `SELECT count(*) FROM "victims" WHERE "victims"."status"`) {
			counted = statement
		}
	}
	if counted == "" || !strings.Contains(counted, `"deleted_at" IS NULL`) {
		t.Fatalf("the running count must exclude deleted victims by default: %s", counted)
	}
}
