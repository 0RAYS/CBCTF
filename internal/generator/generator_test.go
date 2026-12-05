package generator

import (
	"encoding/base64"
	"errors"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

type failingReader struct{}

func (failingReader) Read([]byte) (int, error) {
	return 0, errors.New("copy failed")
}

func TestInstallReplacesTheDestination(t *testing.T) {
	dir := t.TempDir()
	destination := filepath.Join(dir, "generator")
	if err := os.WriteFile(destination, []byte("previous"), 0755); err != nil {
		t.Fatal(err)
	}
	if err := install(destination, strings.NewReader("current")); err != nil {
		t.Fatal(err)
	}
	content, err := os.ReadFile(destination)
	if err != nil || string(content) != "current" {
		t.Fatalf("destination content: %q %v", content, err)
	}
	entries, err := os.ReadDir(dir)
	if err != nil {
		t.Fatal(err)
	}
	if len(entries) != 1 {
		t.Fatalf("temporary file left behind: %v", entries)
	}
}

func TestInstallKeepsThePreviousFileWhenTheCopyFails(t *testing.T) {
	dir := t.TempDir()
	destination := filepath.Join(dir, "generator")
	if err := os.WriteFile(destination, []byte("previous"), 0755); err != nil {
		t.Fatal(err)
	}
	err := install(destination, io.MultiReader(strings.NewReader("partial"), failingReader{}))
	if err == nil {
		t.Fatal("a failed copy must be reported")
	}
	content, err := os.ReadFile(destination)
	if err != nil || string(content) != "previous" {
		t.Fatalf("destination content: %q %v", content, err)
	}
	entries, err := os.ReadDir(dir)
	if err != nil {
		t.Fatal(err)
	}
	if len(entries) != 1 {
		t.Fatalf("temporary file left behind: %v", entries)
	}
}

func TestRunScriptFlagContract(t *testing.T) {
	want := []string{"flag{with,comma}", "flag{中文}", "flag{quote'and\"newline\n}"}
	outer, err := base64.StdEncoding.DecodeString(EncodeFlags(want))
	if err != nil {
		t.Fatal(err)
	}
	parts := strings.Split(string(outer), ",")
	if len(parts) != len(want) {
		t.Fatalf("flag boundaries lost: %d", len(parts))
	}
	for i, part := range parts {
		value, err := base64.StdEncoding.DecodeString(part)
		if err != nil || string(value) != want[i] {
			t.Fatalf("flag %d was changed", i)
		}
	}
}
