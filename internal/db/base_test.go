package db

import (
	"strings"
	"testing"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"

	"CBCTF/internal/model"
)

func baseTestDB(t *testing.T) *gorm.DB {
	t.Helper()
	database, err := gorm.Open(postgres.Open("host=127.0.0.1 dbname=test"), &gorm.Config{
		DryRun: true, DisableAutomaticPing: true, SkipDefaultTransaction: true, Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatal(err)
	}
	pool, _ := database.DB()
	t.Cleanup(func() { _ = pool.Close() })
	return database
}

func TestCreateDoesNotLookUpTheUnassignedPrimaryKey(t *testing.T) {
	database := baseTestDB(t)
	var statements []string
	if err := database.Callback().Query().After("gorm:query").Register("test:capture", func(tx *gorm.DB) {
		statements = append(statements, tx.Statement.SQL.String())
	}); err != nil {
		t.Fatal(err)
	}
	if _, ret := InitChallengeRepo(database).Create(model.Challenge{RandID: "rand"}); !ret.OK {
		t.Fatal(ret)
	}
	for _, statement := range statements {
		if strings.Contains(statement, `"id" IS NULL`) {
			t.Fatalf("insert looked up the unassigned primary key: %s", statement)
		}
	}
	if len(statements) == 0 {
		t.Fatal("the unique rand_id must still be looked up before the insert")
	}
}
