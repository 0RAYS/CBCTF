package router

import (
	"encoding/json"
	"net/http/httptest"
	"os"
	"reflect"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/gin-gonic/gin/binding"

	"CBCTF/internal/config"
	"CBCTF/internal/dto"
	"CBCTF/internal/i18n"
	"CBCTF/internal/service"
)

func TestSystemConfigExposesEditableSettings(t *testing.T) {
	previous, bundle := config.Get(), i18n.Bundle
	t.Cleanup(func() {
		config.Set(previous)
		i18n.Bundle = bundle
	})
	config.Set(&config.Config{})
	config.Get().K8S.Capture.Enabled = false
	config.Get().K8S.Generator.Image = "registry.example/generator:v3"
	config.Get().K8S.Generator.PoolSize = 0
	i18n.Init()

	recorder := httptest.NewRecorder()
	ctx, _ := gin.CreateTestContext(recorder)
	ctx.Request = httptest.NewRequest("GET", "/admin/system/config", nil)
	SystemConfig(ctx)
	var response struct {
		Code int                        `json:"code"`
		Data map[string]json.RawMessage `json:"data"`
	}
	if err := json.Unmarshal(recorder.Body.Bytes(), &response); err != nil {
		t.Fatal(err)
	}
	if response.Code != 200 {
		t.Fatal(recorder.Body.String())
	}
	formType := reflect.TypeFor[dto.UpdateSettingForm]()
	for field := range formType.Fields() {
		key := field.Tag.Get("json")
		if key == "gin_jwt_secret" {
			continue
		}
		if _, exists := response.Data[key]; !exists {
			t.Errorf("editable setting %s is missing from GET", key)
		}
	}
	for key, want := range map[string]string{
		"k8s_capture_enabled":     "false",
		"k8s_generator_image":     `"registry.example/generator:v3"`,
		"k8s_generator_pool_size": "0",
	} {
		if string(response.Data[key]) != want {
			t.Errorf("%s = %s, want %s", key, response.Data[key], want)
		}
	}
}

func TestSystemConfigReturnsFrpsInTheShapeTheUpdateAccepts(t *testing.T) {
	previous, bundle := config.Get(), i18n.Bundle
	t.Cleanup(func() {
		config.Set(previous)
		i18n.Bundle = bundle
	})
	config.Set(&config.Config{})
	if err := json.Unmarshal([]byte(`[{"host":"frps.example.com","port":7000,"token":"secret","allowed":[{"from":10000,"to":30000,"exclude":[20000]}]}]`), &config.Get().K8S.Frp.Frps); err != nil {
		t.Fatal(err)
	}
	i18n.Init()

	recorder := httptest.NewRecorder()
	ctx, _ := gin.CreateTestContext(recorder)
	ctx.Request = httptest.NewRequest("GET", "/admin/system/config", nil)
	SystemConfig(ctx)
	var response struct {
		Data struct {
			Frps json.RawMessage `json:"k8s_frp_frps"`
		} `json:"data"`
	}
	if err := json.Unmarshal(recorder.Body.Bytes(), &response); err != nil {
		t.Fatal(err)
	}
	var servers []config.FrpsConfig
	if err := json.Unmarshal(response.Data.Frps, &servers); err != nil {
		t.Fatal(err)
	}
	want := config.Get().K8S.Frp.Frps[0]
	if len(servers) != 1 || servers[0].Host != want.Host || servers[0].Port != want.Port {
		t.Fatalf("frps = %+v, want host %s and port %d", servers, want.Host, want.Port)
	}
	if servers[0].Token != "" {
		t.Fatalf("token = %q, want it masked", servers[0].Token)
	}
	if !reflect.DeepEqual(servers[0].Allowed, want.Allowed) {
		t.Fatalf("allowed = %+v, want %+v", servers[0].Allowed, want.Allowed)
	}

	// The form submits the list it read, so the masked servers have to pass the update validation.
	var form dto.UpdateSettingForm
	if err := json.Unmarshal([]byte(`{"k8s_frp_frps":`+string(response.Data.Frps)+`}`), &form); err != nil {
		t.Fatal(err)
	}
	if err := binding.Validator.ValidateStruct(form); err != nil {
		t.Fatalf("the frps list read from the API cannot be submitted back: %v", err)
	}
}

func TestWorkloadSettingsPreserveExplicitZeroValues(t *testing.T) {
	var form dto.UpdateSettingForm
	if err := json.Unmarshal([]byte(`{"k8s_capture_enabled":false,"k8s_generator_image":"generator:v1","k8s_generator_pool_size":0}`), &form); err != nil {
		t.Fatal(err)
	}
	if err := binding.Validator.ValidateStruct(form); err != nil {
		t.Fatal(err)
	}
	if form.K8SCaptureEnabled == nil || *form.K8SCaptureEnabled || form.K8SGeneratorPoolSize == nil || *form.K8SGeneratorPoolSize != 0 {
		t.Fatal("explicit clear/disable was treated as missing")
	}
	form.K8SGeneratorPoolSize = new(-1)
	if err := binding.Validator.ValidateStruct(form); err == nil {
		t.Fatal("negative pool size accepted")
	}
	form.K8SGeneratorPoolSize = new(0)
	form.K8SGeneratorImage = new("")
	if err := binding.Validator.ValidateStruct(form); err == nil {
		t.Fatal("empty worker image accepted")
	}
}

func TestGeoCityDBSettings(t *testing.T) {
	previous, bundle := config.Get(), i18n.Bundle
	t.Cleanup(func() {
		config.Set(previous)
		i18n.Bundle = bundle
	})
	t.Chdir(t.TempDir())
	config.Set(&config.Config{})
	const source = "https://cdn.example.com/GeoLite2-City.mmdb.gz"
	config.Get().GeoCityDB.URL = source
	i18n.Init()
	modified := time.Date(2026, time.January, 2, 3, 4, 5, 0, time.UTC)
	read := func() map[string]any {
		recorder := httptest.NewRecorder()
		ctx, _ := gin.CreateTestContext(recorder)
		ctx.Request = httptest.NewRequest("GET", "/admin/system/config", nil)
		SystemConfig(ctx)
		var response struct {
			Code int            `json:"code"`
			Data map[string]any `json:"data"`
		}
		if err := json.Unmarshal(recorder.Body.Bytes(), &response); err != nil {
			t.Fatal(err)
		}
		if response.Code != 200 {
			t.Fatal(recorder.Body.String())
		}
		return response.Data
	}
	if data := read(); data["geocity_db"] != "" || data["geocity_db_updated_at"] != "" || data["geocity_db_url"] != source {
		t.Fatalf("settings without a database = %v", data)
	}
	if err := os.MkdirAll(config.DataDir, 0o755); err != nil {
		t.Fatal(err)
	}
	path := service.GeoCityDBPath()
	if err := os.WriteFile(path, []byte("database"), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.Chtimes(path, modified, modified); err != nil {
		t.Fatal(err)
	}
	data := read()
	if data["geocity_db"] != path || data["geocity_db_updated_at"] != modified.Format(time.RFC3339) {
		t.Fatalf("settings with a database = %v", data)
	}

	for _, tc := range []struct {
		value string
		valid bool
	}{
		{value: `""`, valid: true},
		{value: `"https://cdn.example.com/GeoLite2-City.mmdb.gz"`, valid: true},
		{value: `"not a url"`, valid: false},
	} {
		var form dto.UpdateSettingForm
		if err := json.Unmarshal([]byte(`{"geocity_db_url":`+tc.value+`}`), &form); err != nil {
			t.Fatal(err)
		}
		if valid := binding.Validator.ValidateStruct(form) == nil; valid != tc.valid {
			t.Errorf("geocity_db_url %s valid = %t, want %t", tc.value, valid, tc.valid)
		}
	}
}
