package service

import (
	"os"
	"path/filepath"
	"testing"

	"CBCTF/internal/model"
)

// TestExampleComposesKeepVMExtensionsOnVMs 保证示例 compose 只在虚拟机 service 上声明 x-boot 与 x-cloudinit。
func TestExampleComposesKeepVMExtensionsOnVMs(t *testing.T) {
	dir, err := filepath.Abs(filepath.Join("..", "..", "example", "pods"))
	if err != nil {
		t.Fatal(err)
	}
	entries, err := os.ReadDir(dir)
	if err != nil {
		t.Fatal(err)
	}
	checked := 0
	for _, entry := range entries {
		if !entry.IsDir() {
			continue
		}
		path := filepath.Join(dir, entry.Name(), "docker-compose.yaml")
		raw, err := os.ReadFile(path)
		if err != nil {
			t.Fatal(err)
		}
		project, ret := loadComposeProject(string(raw), "example")
		if !ret.OK || project == nil {
			t.Fatalf("%s: %s", path, ret.Msg)
		}
		checked++
		for name, service := range project.Services {
			if kubeVirt, _ := service.Extensions[model.XKubeVirtExtension].(bool); kubeVirt {
				continue
			}
			if boot, ok := service.Extensions[model.XBootExtension].(model.XBoot); ok && (boot.Bootloader != "" || boot.SecureBoot) {
				t.Errorf("%s: service %s declares x-boot without x-isvm", path, name)
			}
			if cloudInit, ok := service.Extensions[model.XCloudInitExtension].(model.CloudInitConfig); ok && !cloudInit.Empty() {
				t.Errorf("%s: service %s declares x-cloudinit without x-isvm", path, name)
			}
		}
	}
	if checked == 0 {
		t.Fatal("no example compose found")
	}
}
