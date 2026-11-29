// Package migration applies the forward-only data migrations of the platform.
//
// A migration carries the release version that introduced the change. The
// platform runs the pending migrations in version order when it starts and
// records them in the cbctf_migrations table, so a database upgraded step by
// step ends up in the same state as one created by the running release.
package migration

import (
	"context"
	"fmt"
	"sort"
	"strings"
	"time"

	"github.com/Masterminds/semver/v3"
	"gorm.io/gorm"

	"CBCTF/internal/log"
)

// Migration is one forward-only step of the data evolution.
type Migration struct {
	// Version is the release that introduced the change and orders the execution.
	Version string
	// Name describes the change in the migration log.
	Name string
	// Up performs the change. It has to be idempotent, a fresh database runs it too.
	Up func(tx *gorm.DB) error
}

// applied is the bookkeeping row of a migration that already ran.
type applied struct {
	Version   string `gorm:"primaryKey"`
	Name      string `gorm:"size:255"`
	AppliedAt time.Time
}

func (applied) TableName() string { return "cbctf_migrations" }

// Apply runs the migrations the running release needs, in version order.
func Apply(tx *gorm.DB, currentVersion string) error {
	release, err := lock(tx)
	if err != nil {
		return err
	}
	defer release()

	if err := tx.AutoMigrate(&applied{}); err != nil {
		return fmt.Errorf("create the migration table: %w", err)
	}
	var records []applied
	if err := tx.Find(&records).Error; err != nil {
		return fmt.Errorf("read the applied migrations: %w", err)
	}
	done := make(map[string]bool, len(records))
	for _, record := range records {
		done[record.Version] = true
	}
	if newer := newest(records); newer != "" && !due(newer, currentVersion) {
		log.Logger.Warningf("The database was migrated to %s but this build is %s: downgrades are not supported", newer, currentVersion)
	}
	for _, m := range pending(migrations, done) {
		if !due(m.Version, currentVersion) {
			log.Logger.Warningf("The migration %s (%s) belongs to a later release and waits for it", m.Version, m.Name)
			continue
		}
		if err := tx.Transaction(func(tx *gorm.DB) error {
			if err := m.Up(tx); err != nil {
				return err
			}
			return tx.Create(&applied{Version: m.Version, Name: m.Name, AppliedAt: time.Now()}).Error
		}); err != nil {
			return fmt.Errorf("the migration %s (%s) failed: %w", m.Version, m.Name, err)
		}
		log.Logger.Infof("Applied the migration %s: %s", m.Version, m.Name)
	}
	return nil
}

// lock serializes the migration run between the platform replicas, so a
// rollout that starts several pods at once applies every migration once.
func lock(tx *gorm.DB) (func(), error) {
	pool, err := tx.DB()
	if err != nil {
		return nil, err
	}
	conn, err := pool.Conn(context.Background())
	if err != nil {
		return nil, err
	}
	if _, err := conn.ExecContext(context.Background(), "SELECT pg_advisory_lock(hashtextextended($1, 0))", "cbctf:migration"); err != nil {
		_ = conn.Close()
		return nil, fmt.Errorf("lock the migrations: %w", err)
	}
	return func() {
		_, _ = conn.ExecContext(context.Background(), "SELECT pg_advisory_unlock(hashtextextended($1, 0))", "cbctf:migration")
		_ = conn.Close()
	}, nil
}

// pending returns the migrations that did not run yet, oldest version first.
func pending(migrations []Migration, done map[string]bool) []Migration {
	list := make([]Migration, 0, len(migrations))
	for _, m := range migrations {
		if !done[m.Version] {
			list = append(list, m)
		}
	}
	sort.SliceStable(list, func(i, j int) bool {
		return compareVersions(list[i].Version, list[j].Version) < 0
	})
	return list
}

// due reports whether a migration belongs to the running release. A build
// without a release version carries the newest code and runs everything.
func due(version, current string) bool {
	target, err := semver.NewVersion(version)
	if err != nil {
		log.Logger.Warningf("The migration version %q is not a semantic version", version)
		return true
	}
	running, err := semver.NewVersion(current)
	if err != nil {
		return true
	}
	return !target.GreaterThan(running)
}

// newest returns the highest applied migration version.
func newest(records []applied) string {
	newest := ""
	for _, record := range records {
		if newest == "" || compareVersions(record.Version, newest) > 0 {
			newest = record.Version
		}
	}
	return newest
}

// compareVersions orders two migration versions, the unparsable ones last.
func compareVersions(a, b string) int {
	first, errFirst := semver.NewVersion(a)
	second, errSecond := semver.NewVersion(b)
	switch {
	case errFirst != nil && errSecond != nil:
		return strings.Compare(a, b)
	case errFirst != nil:
		return 1
	case errSecond != nil:
		return -1
	default:
		return first.Compare(second)
	}
}
