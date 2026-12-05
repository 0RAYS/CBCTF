package migration

import (
	"encoding/json"
	"errors"
	"fmt"

	"gorm.io/gorm"

	"CBCTF/internal/model"
)

// migrations lists the data migrations of the platform in the order they run.
// Every entry carries the release that introduced the change, and that version
// decides when it runs: a migration waits for the release it belongs to.
var migrations = []Migration{
	{Version: "0.2.0", Name: "remove the leftovers of the older releases", Up: removeLeftovers},
	{Version: "0.2.2", Name: "drop the flags the platform cannot deliver", Up: removeUndeliverableFlags},
	{Version: "0.4.0", Name: "move the global rate limit into the route rate limits", Up: moveGlobalRateLimit},
	{Version: "0.5.0", Name: "move the rate limit settings into the route management", Up: moveRateLimitSettings},
	{Version: "0.6.0", Name: "rename the stored settings and the rate limit column to semantic names", Up: renameToSemanticNames},
}

// renameToSemanticNames moves every renamed setting to its new key and the
// clients that skip every limit to the column the model declares, so an
// upgraded database keeps the values the operators configured.
func renameToSemanticNames(tx *gorm.DB) error {
	for _, rename := range []struct{ from, to string }{
		{"gin.log.whitelist", "gin.access_log.exclude_paths"},
		{"gin.metrics.whitelist", "gin.metrics.allow_ips"},
		{"gin.pprof.whitelist", "gin.pprof.allow_ips"},
		{"cheat.ip.whitelist", "cheat.ip.exclude"},
		{"webhook.whitelist", "webhook.allowed_targets"},
		{"host", "public_url"},
		{"gin.proxies", "gin.trusted_proxies"},
		{"gin.origins", "gin.allowed_origins"},
		{"asynq.queues.victim", "asynq.concurrency.victim"},
		{"asynq.queues.traffic", "asynq.concurrency.traffic"},
		{"asynq.queues.generator", "asynq.concurrency.generator"},
		{"asynq.queues.attachment", "asynq.concurrency.attachment"},
		{"asynq.queues.email", "asynq.concurrency.email"},
		{"asynq.queues.webhook", "asynq.concurrency.webhook"},
		{"asynq.queues.image", "asynq.concurrency.image"},
		{"k8s.frp.on", "k8s.frp.enabled"},
		{"k8s.frp.frpc", "k8s.frp.frpc_image"},
		{"k8s.frp.nginx", "k8s.frp.nginx_image"},
	} {
		if err := RenameSetting(tx, rename.from, rename.to); err != nil {
			return err
		}
	}
	return renameRateLimitExemptIPs(tx)
}

// renameRateLimitExemptIPs moves the clients that skip every limit to the
// column the model declares. AutoMigrate added the new column before the
// migrations run, so the stored values are copied and the old column dropped.
func renameRateLimitExemptIPs(tx *gorm.DB) error {
	var exists bool
	if err := tx.Raw(
		"select exists (select 1 from information_schema.columns where table_schema = current_schema() and table_name = ? and column_name = ?)",
		"route_rate_limits", "whitelist",
	).Scan(&exists).Error; err != nil {
		return err
	}
	if !exists {
		return nil
	}
	if err := tx.Exec(`update "route_rate_limits" set "exempt_ips" = "whitelist"`).Error; err != nil {
		return err
	}
	return DropColumn(tx, "route_rate_limits", "whitelist")
}

// moveRateLimitSettings hands the rate limit settings of the system settings
// to the route management: the permissions of the route management move into
// the route namespace and the whitelist of the limiter becomes a part of the
// global rate limit.
func moveRateLimitSettings(tx *gorm.DB) error {
	if err := renameRouteRateLimitPermissions(tx); err != nil {
		return err
	}
	return moveRateLimitWhitelist(tx)
}

// renameRouteRateLimitPermissions moves the route rate limit permissions into
// the admin:route namespace, where the route management holds its settings.
// The permission keeps its id, so the roles that hold it keep it.
func renameRouteRateLimitPermissions(tx *gorm.DB) error {
	for _, name := range []struct{ from, to string }{
		{"admin:route_ratelimit:read", "admin:route:ratelimit:read"},
		{"admin:route_ratelimit:update", "admin:route:ratelimit:update"},
	} {
		if err := renamePermission(tx, name.from, name.to, "admin:route:ratelimit"); err != nil {
			return err
		}
	}
	return nil
}

// renamePermission moves a permission to its new name and resource. A
// permission that already carries the new name replaces the old one.
func renamePermission(tx *gorm.DB, oldName, newName, resource string) error {
	var count int64
	if err := tx.Model(&model.Permission{}).Where("name = ?", oldName).Count(&count).Error; err != nil {
		return err
	}
	if count == 0 {
		return nil
	}
	if err := tx.Model(&model.Permission{}).Where("name = ?", newName).Count(&count).Error; err != nil {
		return err
	}
	if count > 0 {
		var old model.Permission
		if err := tx.Where("name = ?", oldName).First(&old).Error; err != nil {
			return err
		}
		if err := tx.Unscoped().Where("permission_id = ?", old.ID).Delete(&model.RolePermission{}).Error; err != nil {
			return err
		}
		return tx.Unscoped().Where("name = ?", oldName).Delete(&model.Permission{}).Error
	}
	return tx.Model(&model.Permission{}).Where("name = ?", oldName).
		Updates(map[string]any{"name": newName, "resource": resource}).Error
}

// moveGlobalRateLimit stores the global rate limit of the system settings in
// the route rate limits, so the route management edits it. The setting is
// dropped by the startup, the value it holds is not lost.
func moveGlobalRateLimit(tx *gorm.DB) error {
	var setting model.Setting
	if err := tx.Where("key = ?", "gin.ratelimit.global").First(&setting).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil
		}
		return err
	}
	limit, err := settingIntValue(setting)
	if err != nil {
		return err
	}
	var existing model.RouteRateLimit
	err = tx.Where("method = ? AND path = ?", model.RateLimitGlobalMethod, model.RateLimitGlobalPath).First(&existing).Error
	if err == nil {
		return nil
	}
	if !errors.Is(err, gorm.ErrRecordNotFound) {
		return err
	}
	return tx.Create(&model.RouteRateLimit{
		Method:  model.RateLimitGlobalMethod,
		Path:    model.RateLimitGlobalPath,
		Limit:   limit,
		Window:  model.RouteRateLimitGlobalDefault.Window,
		Subject: model.RateLimitSubjectIP,
	}).Error
}

// settingIntValue reads the number a setting holds.
func settingIntValue(setting model.Setting) (int64, error) {
	switch value := setting.Value.V.(type) {
	case json.Number:
		return value.Int64()
	case float64:
		return int64(value), nil
	case int64:
		return value, nil
	case int:
		return int64(value), nil
	default:
		return 0, fmt.Errorf("the setting %q does not hold a number", setting.Key)
	}
}

// moveRateLimitWhitelist stores the whitelist of the limiter in the global
// rate limit, so the route management edits it. The setting is dropped by the
// startup, the value it holds is not lost.
func moveRateLimitWhitelist(tx *gorm.DB) error {
	var setting model.Setting
	if err := tx.Where("key = ?", "gin.ratelimit.whitelist").First(&setting).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil
		}
		return err
	}
	whitelist, err := settingStringSliceValue(setting)
	if err != nil {
		return err
	}
	if len(whitelist) == 0 {
		return nil
	}
	var global model.RouteRateLimit
	err = tx.Where("method = ? AND path = ?", model.RateLimitGlobalMethod, model.RateLimitGlobalPath).First(&global).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		global = model.RouteRateLimitGlobalDefault
		global.ExemptIPs = whitelist
		return tx.Create(&global).Error
	}
	if err != nil {
		return err
	}
	global.ExemptIPs = whitelist
	return tx.Save(&global).Error
}

// settingStringSliceValue reads the list of strings a setting holds.
func settingStringSliceValue(setting model.Setting) ([]string, error) {
	switch value := setting.Value.V.(type) {
	case []string:
		return value, nil
	case []any:
		list := make([]string, 0, len(value))
		for _, item := range value {
			text, ok := item.(string)
			if !ok {
				return nil, fmt.Errorf("the setting %q does not hold a list of strings", setting.Key)
			}
			list = append(list, text)
		}
		return list, nil
	default:
		return nil, fmt.Errorf("the setting %q does not hold a list of strings", setting.Key)
	}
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

// removeUndeliverableFlags 删除注入不到客户机的 flag:虚拟机没有环境变量与卷挂载,
// 普通容器没有 cloud-init,这些绑定里的 flag 队伍拿不到,题目的 flag 计数也永远凑不齐。
func removeUndeliverableFlags(tx *gorm.DB) error {
	var challenges []model.Challenge
	if err := tx.Select("id", "template").Find(&challenges).Error; err != nil {
		return err
	}
	for _, challenge := range challenges {
		var flags []model.ChallengeFlag
		if err := tx.Where("challenge_id = ?", challenge.ID).Find(&flags).Error; err != nil {
			return err
		}
		removed := undeliverableFlagIDs(challenge.Template, flags)
		if len(removed) == 0 {
			continue
		}
		if err := tx.Where("challenge_flag_id IN ?", removed).Delete(&model.Submission{}).Error; err != nil {
			return err
		}
		if err := tx.Where("challenge_flag_id IN ?", removed).Delete(&model.TeamFlag{}).Error; err != nil {
			return err
		}
		if err := tx.Where("id IN ?", removed).Delete(&model.ChallengeFlag{}).Error; err != nil {
			return err
		}
	}
	return nil
}

// undeliverableFlagIDs 找出注入不到客户机的 flag:虚拟机没有环境变量与卷挂载,
// 普通容器没有 cloud-init。
func undeliverableFlagIDs(template model.ChallengeTemplate, flags []model.ChallengeFlag) []uint {
	kubevirt := make(map[string]bool)
	for _, pod := range template.Pods {
		for _, container := range pod.Containers {
			kubevirt[container.Key] = container.KubeVirt
		}
	}
	if len(kubevirt) == 0 {
		return nil
	}
	removed := make([]uint, 0)
	for _, flag := range flags {
		isVM, ok := kubevirt[flag.Binding.ContainerKey]
		if !ok {
			continue
		}
		switch flag.Binding.Type {
		case model.EnvFlagBindingType, model.FileFlagBindingType:
			if isVM {
				removed = append(removed, flag.ID)
			}
		case model.CloudInitFileFlagBindingType:
			if !isVM {
				removed = append(removed, flag.ID)
			}
		}
	}
	return removed
}
