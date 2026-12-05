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
