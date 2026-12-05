package cron

import (
	"testing"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"

	"CBCTF/internal/db"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
)

// A task that never reaches a deadline keeps its cron job marked as running forever,
// so every query a task issues has to run under a context that expires.
func TestCronTasksQueryUnderADeadline(t *testing.T) {
	for name, task := range map[string]func() model.RetVal{
		"warm_challenge_images": warmChallengeImagesTask,
		"check_cheat":           checkCheatTask,
		"clear_empty_team":      clearEmptyTeamTask,
		"update_user_ranking":   updateUserRankingTask,
		"detect_images":         detectImagesTask,
	} {
		t.Run(name, func(t *testing.T) {
			log.Init()
			database, err := gorm.Open(postgres.Open("host=127.0.0.1 dbname=test"), &gorm.Config{
				DryRun: true, DisableAutomaticPing: true, SkipDefaultTransaction: true, Logger: logger.Default.LogMode(logger.Silent),
			})
			if err != nil {
				t.Fatal(err)
			}
			pool, _ := database.DB()
			t.Cleanup(func() { _ = pool.Close() })
			previous := db.CronDB
			db.CronDB = database
			t.Cleanup(func() { db.CronDB = previous })

			queried, unbounded := 0, make([]string, 0)
			if err = database.Callback().Query().After("gorm:query").Register("test:deadline", func(tx *gorm.DB) {
				queried++
				if _, ok := tx.Statement.Context.Deadline(); !ok {
					unbounded = append(unbounded, tx.Statement.SQL.String())
				}
			}); err != nil {
				t.Fatal(err)
			}

			task()
			if queried == 0 {
				t.Fatal("the task issued no query, so its deadline is untested")
			}
			if len(unbounded) > 0 {
				t.Fatalf("queries without a deadline: %v", unbounded)
			}
		})
	}
}
