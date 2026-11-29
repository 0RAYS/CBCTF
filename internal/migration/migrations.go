package migration

import (
	"gorm.io/gorm"
)

// migrations lists the data migrations of the platform in the order they run.
// Every entry carries the release that introduced the change, and that version
// decides when it runs: a migration waits for the release it belongs to.
var migrations = []Migration{
	{Version: "0.2.0", Name: "remove the leftovers of the older releases", Up: removeLeftovers},
}

// removeLeftovers brings a database that was created by an older release to
// the structure of a fresh one: the columns and the indexes the current
// models do not declare are gone.
func removeLeftovers(tx *gorm.DB) error {
	for _, table := range []struct {
		name    string
		columns []string
	}{
		{name: "generators", columns: []string{"worker_token"}},
		{name: "victims", columns: []string{"access_key", "flag_values", "lease_expire_at", "template_key"}},
	} {
		for _, column := range table.columns {
			if err := DropColumn(tx, table.name, column); err != nil {
				return err
			}
		}
	}
	for _, table := range []struct {
		name    string
		columns []string
	}{
		{name: "role_permissions", columns: []string{"role_id", "permission_id"}},
		{name: "user_contests", columns: []string{"user_id", "contest_id"}},
		{name: "user_groups", columns: []string{"user_id", "group_id"}},
		{name: "user_teams", columns: []string{"user_id", "team_id"}},
	} {
		if err := SetJoinTablePrimaryKey(tx, table.name, table.columns...); err != nil {
			return err
		}
	}
	return nil
}
