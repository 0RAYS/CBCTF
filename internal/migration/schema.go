package migration

import (
	"fmt"
	"strings"

	"gorm.io/gorm"

	"CBCTF/internal/model"
)

// DropColumn removes a column the current models do not declare.
func DropColumn(tx *gorm.DB, table, column string) error {
	return tx.Exec(fmt.Sprintf("alter table %s drop column if exists %s", quote(table), quote(column))).Error
}

// DropTable removes a table the current models do not declare.
func DropTable(tx *gorm.DB, table string) error {
	return tx.Exec(fmt.Sprintf("drop table if exists %s", quote(table))).Error
}

// SetJoinTablePrimaryKey gives a join table the primary key its model
// declares and drops the indexes an older model left behind.
func SetJoinTablePrimaryKey(tx *gorm.DB, table string, columns ...string) error {
	var indexes []string
	if err := tx.Raw(
		"select indexname from pg_indexes where schemaname = current_schema() and tablename = ? and indexname <> ?",
		table, table+"_pkey",
	).Scan(&indexes).Error; err != nil {
		return err
	}
	for _, index := range indexes {
		if err := tx.Exec(fmt.Sprintf("drop index if exists %s", quote(index))).Error; err != nil {
			return err
		}
	}
	constraint := table + "_pkey"
	if err := tx.Exec(fmt.Sprintf("alter table %s drop constraint if exists %s", quote(table), quote(constraint))).Error; err != nil {
		return err
	}
	quoted := make([]string, 0, len(columns))
	for _, column := range columns {
		quoted = append(quoted, quote(column))
	}
	return tx.Exec(fmt.Sprintf(
		"alter table %s add constraint %s primary key (%s)", quote(table), quote(constraint), strings.Join(quoted, ", "),
	)).Error
}

// RenameSetting moves a setting to its new key and keeps the configured value.
func RenameSetting(tx *gorm.DB, oldKey, newKey string) error {
	var count int64
	if err := tx.Model(&model.Setting{}).Where("key = ?", oldKey).Count(&count).Error; err != nil {
		return err
	}
	if count == 0 {
		return nil
	}
	if err := tx.Model(&model.Setting{}).Where("key = ?", newKey).Count(&count).Error; err != nil {
		return err
	}
	if count > 0 {
		return tx.Unscoped().Where("key = ?", oldKey).Delete(&model.Setting{}).Error
	}
	return tx.Model(&model.Setting{}).Where("key = ?", oldKey).Update("key", newKey).Error
}

// DeleteSetting removes a setting the running release does not use.
func DeleteSetting(tx *gorm.DB, key string) error {
	return tx.Unscoped().Where("key = ?", key).Delete(&model.Setting{}).Error
}

// quote renders a SQL identifier.
func quote(name string) string {
	return `"` + strings.ReplaceAll(name, `"`, `""`) + `"`
}
