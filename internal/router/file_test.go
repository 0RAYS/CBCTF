package router

import (
	"bytes"
	"mime/multipart"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"

	"CBCTF/internal/db"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
	"CBCTF/internal/utils"
)

func TestFailedUploadDropsTheFileRecord(t *testing.T) {
	log.Init()
	database, err := gorm.Open(postgres.Open("host=127.0.0.1 dbname=test"), &gorm.Config{
		DryRun: true, DisableAutomaticPing: true, SkipDefaultTransaction: true, Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatal(err)
	}
	pool, _ := database.DB()
	t.Cleanup(func() { _ = pool.Close() })
	var statements []string
	if err = database.Callback().Query().After("gorm:query").Register("test:capture", func(tx *gorm.DB) {
		statements = append(statements, tx.Statement.SQL.String())
	}); err != nil {
		t.Fatal(err)
	}
	previous := db.DB
	db.DB = database
	t.Cleanup(func() { db.DB = previous })

	// 目标路径的父目录是一个文件，写入必然失败。
	blocker := filepath.Join(t.TempDir(), "blocker")
	if err = os.WriteFile(blocker, []byte("not a directory"), 0600); err != nil {
		t.Fatal(err)
	}
	record := model.File{RandID: utils.UUID(), Path: model.FilePath(filepath.Join(blocker, "picture.png"))}

	var body bytes.Buffer
	writer := multipart.NewWriter(&body)
	part, err := writer.CreateFormFile(string(model.PictureFileType), "picture.png")
	if err != nil {
		t.Fatal(err)
	}
	if _, err = part.Write([]byte("png")); err != nil {
		t.Fatal(err)
	}
	if err = writer.Close(); err != nil {
		t.Fatal(err)
	}

	gin.SetMode(gin.TestMode)
	ctx, _ := gin.CreateTestContext(httptest.NewRecorder())
	ctx.Request = httptest.NewRequest("POST", "/upload", &body)
	ctx.Request.Header.Set("Content-Type", writer.FormDataContentType())
	header, err := ctx.FormFile(string(model.PictureFileType))
	if err != nil {
		t.Fatal(err)
	}

	if err = saveUploadedFile(ctx, header, record); err == nil {
		t.Fatal("an unwritable destination must fail")
	}
	joined := strings.Join(statements, "\n")
	if !strings.Contains(joined, `FROM "files" WHERE rand_id IN`) {
		t.Fatalf("the record of a failed upload was not dropped: %s", joined)
	}
}

func TestUploadCreatesMissingParentDirectory(t *testing.T) {
	var body bytes.Buffer
	writer := multipart.NewWriter(&body)
	part, err := writer.CreateFormFile(string(model.PictureFileType), "picture.png")
	if err != nil {
		t.Fatal(err)
	}
	if _, err = part.Write([]byte("png")); err != nil {
		t.Fatal(err)
	}
	if err = writer.Close(); err != nil {
		t.Fatal(err)
	}

	gin.SetMode(gin.TestMode)
	ctx, _ := gin.CreateTestContext(httptest.NewRecorder())
	ctx.Request = httptest.NewRequest("POST", "/upload", &body)
	ctx.Request.Header.Set("Content-Type", writer.FormDataContentType())
	header, err := ctx.FormFile(string(model.PictureFileType))
	if err != nil {
		t.Fatal(err)
	}
	path := filepath.Join(t.TempDir(), "pictures", "nested", "picture.png")
	record := model.File{RandID: utils.UUID(), Path: model.FilePath(path)}
	if err = saveUploadedFile(ctx, header, record); err != nil {
		t.Fatal(err)
	}
	data, err := os.ReadFile(path)
	if err != nil || string(data) != "png" {
		t.Fatalf("uploaded file missing: %q %v", data, err)
	}
}
