package service

import (
	"bytes"
	"mime/multipart"
	"net/http/httptest"
	"testing"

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
