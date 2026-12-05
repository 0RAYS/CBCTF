package service

import (
	"context"
	"database/sql"
	"database/sql/driver"
	"errors"
	"fmt"
	"io"
	"testing"

	goredis "github.com/redis/go-redis/v9"
	"gorm.io/gorm"

	"CBCTF/internal/model"
	"CBCTF/internal/redis"
)

// emptyRowsConnector 给出没有任何数据行的结果集，gorm 的 Scan 在 DryRun 下也能走完。
type emptyRowsConnector struct{}

func (emptyRowsConnector) Connect(context.Context) (driver.Conn, error) { return emptyRowsConn{}, nil }
func (emptyRowsConnector) Driver() driver.Driver                        { return nil }

type emptyRowsConn struct{}

func (emptyRowsConn) Prepare(string) (driver.Stmt, error) {
	return nil, errors.New("prepare is not supported")
}
func (emptyRowsConn) Close() error { return nil }
func (emptyRowsConn) Begin() (driver.Tx, error) {
	return nil, errors.New("transactions are not supported")
}
func (emptyRowsConn) QueryContext(context.Context, string, []driver.NamedValue) (driver.Rows, error) {
	return emptyRows{}, nil
}

type emptyRows struct{}

func (emptyRows) Columns() []string         { return []string{"team_id", "count"} }
func (emptyRows) Close() error              { return nil }
func (emptyRows) Next([]driver.Value) error { return io.EOF }

// allowScan 让 Scan 形状的查询在 DryRun 会话里返回空结果而不是报错。
func allowScan(t *testing.T, database *gorm.DB) {
	t.Helper()
	pool := sql.OpenDB(emptyRowsConnector{})
	t.Cleanup(func() { _ = pool.Close() })
	rows, err := pool.QueryContext(context.Background(), "")
	if err != nil {
		t.Fatal(err)
	}
	_ = rows.Close()
	if err = database.Callback().Row().After("gorm:row").Register("test:allow_scan_"+t.Name(), func(tx *gorm.DB) {
		tx.Statement.Dest = rows
	}); err != nil {
		t.Fatal(err)
	}
}

func TestLeaderboardMatrixOrdersChallengesByID(t *testing.T) {
	database := queryFailureDB(t)
	allowScan(t, database)
	old := redis.RDB
	client := goredis.NewClient(&goredis.Options{})
	redis.RDB = client
	t.Cleanup(func() { redis.RDB = old; _ = client.Close() })
	client.AddHook(&unavailableRankingCache{})

	// 题目 ID 升序与 rand id 的字典序相反，顺序来自 map 遍历时几乎不可能碰对。
	const challengeCount = 10
	flags := make([]model.ChallengeFlag, 0, challengeCount)
	challenges := make([]model.Challenge, 0, challengeCount)
	for i := range challengeCount {
		randID := fmt.Sprintf("challenge-%02d", challengeCount-i-1)
		flags = append(flags, model.ChallengeFlag{ID: uint(i + 1), Challenge: model.Challenge{RandID: randID}})
		challenges = append(challenges, model.Challenge{ID: uint(i + 1), RandID: randID})
	}
	if err := database.Callback().Query().After("gorm:query").Register("test:matrix_rows", func(tx *gorm.DB) {
		switch dst := tx.Statement.Dest.(type) {
		case *int64:
			*dst = 1
			// gorm 在 RowsAffected 不为 1 时用 RowsAffected 覆盖 count。
			tx.RowsAffected = 1
		case *[]model.Team:
			*dst = []model.Team{{ID: 1}}
		case *[]model.ChallengeFlag:
			*dst = flags
		case *[]model.Challenge:
			*dst = challenges
		}
	}); err != nil {
		t.Fatal(err)
	}

	views, _, ret := GetLeaderboardMatrixViews(database, model.Contest{ID: 1}, 10, 0, false)
	if !ret.OK || len(views) != 1 {
		t.Fatalf("matrix: %+v", ret)
	}
	if len(views[0].Challenges) != challengeCount {
		t.Fatalf("challenges: %+v", views[0].Challenges)
	}
	for i, challenge := range views[0].Challenges {
		if want := fmt.Sprintf("challenge-%02d", challengeCount-i-1); challenge.ID != want {
			t.Fatalf("challenge at %d = %s, want %s", i, challenge.ID, want)
		}
	}
}
