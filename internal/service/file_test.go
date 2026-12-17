package service

import (
	"bytes"
	"errors"
	"mime/multipart"
	"net/http/httptest"
	"testing"

	"gorm.io/gorm"

	"CBCTF/internal/model"
)

func writeupHeader(t *testing.T) *multipart.FileHeader {
	t.Helper()
	var body bytes.Buffer
	writer := multipart.NewWriter(&body)
	part, err := writer.CreateFormFile("writeup", "writeup.pdf")
	if err != nil {
		t.Fatal(err)
	}
	if _, err = part.Write([]byte("pdf")); err != nil {
		t.Fatal(err)
	}
	if err = writer.Close(); err != nil {
		t.Fatal(err)
	}
	request := httptest.NewRequest("POST", "/writeup", &body)
	request.Header.Set("Content-Type", writer.FormDataContentType())
	if err = request.ParseMultipartForm(1 << 20); err != nil {
		t.Fatal(err)
	}
	_, header, err := request.FormFile("writeup")
	if err != nil {
		t.Fatal(err)
	}
	return header
}

func TestWriteupUploadsGetDistinctPaths(t *testing.T) {
	database := queryFailureDB(t)
	header := writeupHeader(t)
	first, ret := SaveWriteup(database, model.Contest{ID: 1}, model.Team{ID: 2}, header)
	if !ret.OK {
		t.Fatal(ret)
	}
	second, ret := SaveWriteup(database, model.Contest{ID: 1}, model.Team{ID: 2}, header)
	if !ret.OK {
		t.Fatal(ret)
	}
	if first.Path == second.Path {
		t.Fatalf("writeup uploads share a path: %s", first.Path)
	}
}

func TestSaveChallengeCreateFailureKeepsExistingRecord(t *testing.T) {
	database := queryFailureDB(t)
	deleted := false
	_ = database.Callback().Query().After("gorm:query").Register("test:existing_challenge_file", func(tx *gorm.DB) {
		if dst, ok := tx.Statement.Dest.(*model.File); ok {
			*dst = model.File{ID: 1, RandID: "old", Hash: "old", Path: model.FilePath("data/challenges/1/attachment.zip")}
			tx.RowsAffected = 1
		}
	})
	_ = database.Callback().Create().Before("gorm:create").Register("test:fail_create", func(tx *gorm.DB) {
		_ = tx.AddError(errors.New("create failed"))
	})
	_ = database.Callback().Delete().Before("gorm:delete").Register("test:track_delete", func(*gorm.DB) {
		deleted = true
	})
	header := writeupHeader(t)
	_, ret := SaveChallenge(database, model.Challenge{ID: 1, Type: model.StaticChallengeType}, header, "data/challenges/1/attachment.zip")
	if ret.OK {
		t.Fatal("create failure reported success")
	}
	if deleted {
		t.Fatal("old attachment record was deleted before the new one was created")
	}
}
