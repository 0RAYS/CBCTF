package router

import (
	"bytes"
	"encoding/json"
	"mime/multipart"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"

	"github.com/gin-gonic/gin"

	"CBCTF/internal/config"
	"CBCTF/internal/i18n"
	"CBCTF/internal/log"
)

func TestInvalidGeoCityUploadKeepsCurrentDatabase(t *testing.T) {
	t.Chdir(t.TempDir())
	log.Init()
	i18n.Init()
	path := filepath.Join(config.DataDir, "GeoLite2-City.mmdb")
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, []byte("current"), 0o600); err != nil {
		t.Fatal(err)
	}

	var body bytes.Buffer
	writer := multipart.NewWriter(&body)
	part, err := writer.CreateFormFile("file", "GeoLite2-City.mmdb")
	if err != nil {
		t.Fatal(err)
	}
	if _, err = part.Write([]byte("not a mmdb file")); err != nil {
		t.Fatal(err)
	}
	if err = writer.Close(); err != nil {
		t.Fatal(err)
	}
	gin.SetMode(gin.TestMode)
	recorder := httptest.NewRecorder()
	ctx, _ := gin.CreateTestContext(recorder)
	ctx.Request = httptest.NewRequest("POST", "/admin/system/geocity-db", &body)
	ctx.Request.Header.Set("Content-Type", writer.FormDataContentType())

	UploadGeoCityDB(ctx)

	var response map[string]any
	if err = json.Unmarshal(recorder.Body.Bytes(), &response); err != nil {
		t.Fatal(err)
	}
	if response["code"] == float64(0) {
		t.Fatalf("invalid database accepted: %s", recorder.Body.String())
	}
	data, err := os.ReadFile(path)
	if err != nil || string(data) != "current" {
		t.Fatalf("current database changed: %q %v", data, err)
	}
	entries, err := os.ReadDir(config.DataDir)
	if err != nil {
		t.Fatal(err)
	}
	if len(entries) != 1 || entries[0].Name() != "GeoLite2-City.mmdb" {
		t.Fatalf("upload left temporary files: %v", entries)
	}
}
