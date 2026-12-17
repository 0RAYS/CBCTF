package service

import (
	"strings"
	"testing"

	"gorm.io/gorm"

	"CBCTF/internal/dto"
	"CBCTF/internal/model"
)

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
	tx := queryFailureDB(t)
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
	tx := queryFailureDB(t)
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

func TestVictimListRejectsNonContainerChallenge(t *testing.T) {
	tx := queryFailureDB(t)
	if err := tx.Callback().Query().After("gorm:query").Register("test:challenge_type", func(query *gorm.DB) {
		if challenge, ok := query.Statement.Dest.(*model.Challenge); ok {
			challenge.ID = 1
			challenge.Type = model.StaticChallengeType
		}
	}); err != nil {
		t.Fatal(err)
	}
	statements := captureSQL(t, tx)
	if _, _, _, ret := GetVictims(tx, model.Contest{}, dto.GetVictimsForm{ChallengeID: "static"}); ret.OK {
		t.Fatal("a non-container challenge must not produce an empty victim list")
	}
	for _, statement := range *statements {
		if strings.HasPrefix(statement, `SELECT * FROM "victims"`) {
			t.Fatalf("victim list was queried for a rejected challenge: %s", statement)
		}
	}
}
