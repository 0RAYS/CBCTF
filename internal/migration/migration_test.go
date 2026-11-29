package migration

import (
	"testing"

	"gorm.io/gorm"
)

func migrationList(versions ...string) []Migration {
	list := make([]Migration, 0, len(versions))
	for _, version := range versions {
		list = append(list, Migration{Version: version, Name: version, Up: func(*gorm.DB) error { return nil }})
	}
	return list
}

func TestMigrationsRunInVersionOrder(t *testing.T) {
	pending := pending(migrationList("0.10.0", "0.2.0", "0.1.0"), map[string]bool{})
	if len(pending) != 3 {
		t.Fatalf("expected three pending migrations, got %d", len(pending))
	}
	for i, expected := range []string{"0.1.0", "0.2.0", "0.10.0"} {
		if pending[i].Version != expected {
			t.Fatalf("migration %d runs %s, expected %s", i, pending[i].Version, expected)
		}
	}
}

func TestAppliedMigrationsDoNotRunAgain(t *testing.T) {
	pending := pending(migrationList("0.1.0", "0.2.0"), map[string]bool{"0.1.0": true})
	if len(pending) != 1 || pending[0].Version != "0.2.0" {
		t.Fatalf("the applied migration ran again: %v", pending)
	}
}

func TestAMigrationWaitsForItsRelease(t *testing.T) {
	if !due("0.2.0", "0.2.0") {
		t.Fatal("the migration of the running release did not run")
	}
	if due("0.2.0", "0.1.0") {
		t.Fatal("the migration of a later release ran")
	}
	if !due("0.2.0", "dev") {
		t.Fatal("a build without a release version skipped a migration")
	}
	if !due("0.1.0", "0.2.0") {
		t.Fatal("the migration of an older release did not run")
	}
}

func TestTheNewestAppliedVersionIsFound(t *testing.T) {
	records := []applied{{Version: "0.1.0"}, {Version: "0.10.0"}, {Version: "0.2.0"}}
	if newest := newest(records); newest != "0.10.0" {
		t.Fatalf("the newest applied migration is %s", newest)
	}
}
