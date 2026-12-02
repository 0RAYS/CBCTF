package migration

import (
	"os"
	"testing"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"

	"CBCTF/internal/model"
)

// permissionRenameDB 在事务内建立权限与角色关联的临时表。
func permissionRenameDB(t *testing.T) *gorm.DB {
	t.Helper()
	dsn := os.Getenv("CBCTF_TEST_POSTGRES_DSN")
	if dsn == "" {
		t.Skip("CBCTF_TEST_POSTGRES_DSN is not set")
	}
	database, err := gorm.Open(postgres.Open(dsn), &gorm.Config{})
	if err != nil {
		t.Fatal(err)
	}
	pool, err := database.DB()
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = pool.Close() })
	tx := database.Begin()
	if tx.Error != nil {
		t.Fatal(tx.Error)
	}
	t.Cleanup(func() { _ = tx.Rollback() })
	for _, ddl := range []string{
		`CREATE TEMP TABLE permissions (id bigserial PRIMARY KEY, name text, resource text, operation text, description text, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz, version bigint)`,
		`CREATE TEMP TABLE role_permissions (role_id bigint, permission_id bigint)`,
	} {
		if err = tx.Exec(ddl).Error; err != nil {
			t.Fatal(err)
		}
	}
	return tx
}

func TestRenameRouteRateLimitPermissionsKeepsTheRoleAssignment(t *testing.T) {
	tx := permissionRenameDB(t)
	permission := model.Permission{Name: "admin:route_ratelimit:read", Resource: "admin:route_ratelimit", Operation: "read"}
	if err := tx.Create(&permission).Error; err != nil {
		t.Fatal(err)
	}
	if err := tx.Create(&model.RolePermission{RoleID: 1, PermissionID: permission.ID}).Error; err != nil {
		t.Fatal(err)
	}
	if err := renameRouteRateLimitPermissions(tx); err != nil {
		t.Fatal(err)
	}
	var renamed model.Permission
	if err := tx.Where("id = ?", permission.ID).First(&renamed).Error; err != nil {
		t.Fatal(err)
	}
	if renamed.Name != "admin:route:ratelimit:read" || renamed.Resource != "admin:route:ratelimit" {
		t.Fatalf("the permission is %s on %s", renamed.Name, renamed.Resource)
	}
	var assignments int64
	if err := tx.Model(&model.RolePermission{}).Where("permission_id = ?", permission.ID).Count(&assignments).Error; err != nil {
		t.Fatal(err)
	}
	if assignments != 1 {
		t.Fatalf("the permission has %d role assignments, expected one", assignments)
	}
}

func TestRenameRouteRateLimitPermissionsDropsTheReplacedPermission(t *testing.T) {
	tx := permissionRenameDB(t)
	old := model.Permission{Name: "admin:route_ratelimit:update", Resource: "admin:route_ratelimit", Operation: "update"}
	current := model.Permission{Name: "admin:route:ratelimit:update", Resource: "admin:route:ratelimit", Operation: "update"}
	if err := tx.Create(&old).Error; err != nil {
		t.Fatal(err)
	}
	if err := tx.Create(&current).Error; err != nil {
		t.Fatal(err)
	}
	if err := tx.Create(&model.RolePermission{RoleID: 1, PermissionID: old.ID}).Error; err != nil {
		t.Fatal(err)
	}
	if err := renameRouteRateLimitPermissions(tx); err != nil {
		t.Fatal(err)
	}
	var permissions []model.Permission
	if err := tx.Find(&permissions).Error; err != nil {
		t.Fatal(err)
	}
	if len(permissions) != 1 || permissions[0].Name != "admin:route:ratelimit:update" {
		t.Fatalf("the permissions are %v", permissions)
	}
	var assignments int64
	if err := tx.Model(&model.RolePermission{}).Count(&assignments).Error; err != nil {
		t.Fatal(err)
	}
	if assignments != 0 {
		t.Fatalf("the replaced permission kept %d role assignments", assignments)
	}
}

func TestRenameRouteRateLimitPermissionsRunsOnAFreshDatabase(t *testing.T) {
	tx := permissionRenameDB(t)
	if err := renameRouteRateLimitPermissions(tx); err != nil {
		t.Fatal(err)
	}
	if err := renameRouteRateLimitPermissions(tx); err != nil {
		t.Fatal(err)
	}
	var permissions []model.Permission
	if err := tx.Find(&permissions).Error; err != nil {
		t.Fatal(err)
	}
	if len(permissions) != 0 {
		t.Fatalf("the migration created permissions: %v", permissions)
	}
}
