package service

import (
	"archive/tar"
	"archive/zip"
	"bytes"
	"compress/gzip"
	"context"
	"encoding/base64"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"CBCTF/internal/config"
)

// geoCityDBFixtureBase64 encodes a minimal GeoLite2-City database: a zero-node
// search tree, the data section separator, and valid metadata.
const geoCityDBFixtureBase64 = "AAAAAAAAAAAAAAAAAAAAAKvN701heE1pbmQuY29t6VtiaW5hcnlfZm9ybWF0X21ham9yX3ZlcnNpb26hAltiaW5hcnlfZm9ybWF0X21pbm9yX3ZlcnNpb26gS2J1aWxkX2Vwb2NoAQIBTWRhdGFiYXNlX3R5cGVNR2VvTGl0ZTItQ2l0eUtkZXNjcmlwdGlvbuFCZW5EdGVzdEppcF92ZXJzaW9uoQRJbGFuZ3VhZ2VzAQRCZW5Kbm9kZV9jb3VudMBLcmVjb3JkX3NpemWhGA=="

// geoCityDBBzip2FixtureBase64 is the same database compressed with bzip2.
const geoCityDBBzip2FixtureBase64 = "QlpoOTFBWSZTWdNRakUAAAB/lXQEAEAAAxAAHL4ACL/333BgCEACICCgAIQiKep+qafqZI/SmR6RoBoZqPETBoU9E9UPU9I0D1NGgABo9QFKLPQjBKRSvlZiui2tVyowwvnyOWVImQMDQqIR0ylJoPUBVPvC6rxtf2ZQ1esjbsKa0PjMERmLEQpOLnBucaJ4Nu8uhd8qpBysCk++lTgHSrreAk6Jg120oxa3IFKAMHEo0YlJpxR8bJYFJs8AbMUJr9XT+/i7kinChIaai1Io"

func geoCityDBFixture(t *testing.T) []byte {
	t.Helper()
	data, err := base64.StdEncoding.DecodeString(geoCityDBFixtureBase64)
	if err != nil {
		t.Fatal(err)
	}
	return data
}

func gzipBytes(t *testing.T, data []byte) []byte {
	t.Helper()
	var buffer bytes.Buffer
	writer := gzip.NewWriter(&buffer)
	if _, err := writer.Write(data); err != nil {
		t.Fatal(err)
	}
	if err := writer.Close(); err != nil {
		t.Fatal(err)
	}
	return buffer.Bytes()
}

func zipBytes(t *testing.T, files map[string][]byte) []byte {
	t.Helper()
	var buffer bytes.Buffer
	writer := zip.NewWriter(&buffer)
	for name, data := range files {
		entry, err := writer.Create(name)
		if err != nil {
			t.Fatal(err)
		}
		if _, err = entry.Write(data); err != nil {
			t.Fatal(err)
		}
	}
	if err := writer.Close(); err != nil {
		t.Fatal(err)
	}
	return buffer.Bytes()
}

func tarBytes(t *testing.T, files map[string][]byte) []byte {
	t.Helper()
	var buffer bytes.Buffer
	writer := tar.NewWriter(&buffer)
	for name, data := range files {
		header := &tar.Header{Name: name, Mode: 0o644, Size: int64(len(data)), Typeflag: tar.TypeReg}
		if err := writer.WriteHeader(header); err != nil {
			t.Fatal(err)
		}
		if _, err := writer.Write(data); err != nil {
			t.Fatal(err)
		}
	}
	if err := writer.Close(); err != nil {
		t.Fatal(err)
	}
	return buffer.Bytes()
}

func TestInstallGeoCityDBAcceptsSupportedFormats(t *testing.T) {
	fixture := geoCityDBFixture(t)
	bzip2Fixture, err := base64.StdEncoding.DecodeString(geoCityDBBzip2FixtureBase64)
	if err != nil {
		t.Fatal(err)
	}
	tarFixture := tarBytes(t, map[string][]byte{
		"GeoLite2-City_20260101/LICENSE.txt":                 []byte("license"),
		"GeoLite2-City_20260101/Other.mmdb":                  []byte("not the city database"),
		"GeoLite2-City_20260101/GeoLite2-City.mmdb":          fixture,
		"GeoLite2-City_20260101/GeoLite2-City-Locations.txt": []byte("locations"),
	})
	for _, tc := range []struct {
		name string
		data []byte
	}{
		{name: "raw", data: fixture},
		{name: "gzip", data: gzipBytes(t, fixture)},
		{name: "zip", data: zipBytes(t, map[string][]byte{
			"GeoLite2-City_20260101/README.txt":         []byte("readme"),
			"GeoLite2-City_20260101/Other.mmdb":         []byte("not the city database"),
			"GeoLite2-City_20260101/GeoLite2-City.mmdb": fixture,
		})},
		{name: "zip fallback", data: zipBytes(t, map[string][]byte{"nested/city.mmdb": fixture})},
		{name: "tar", data: tarFixture},
		{name: "tar.gz", data: gzipBytes(t, tarFixture)},
		{name: "bzip2", data: bzip2Fixture},
	} {
		t.Run(tc.name, func(t *testing.T) {
			t.Chdir(t.TempDir())
			if err := InstallGeoCityDB(bytes.NewReader(tc.data)); err != nil {
				t.Fatalf("install %s: %v", tc.name, err)
			}
			installed, err := os.ReadFile(GeoCityDBPath())
			if err != nil {
				t.Fatal(err)
			}
			if !bytes.Equal(installed, fixture) {
				t.Fatalf("installed database does not match the fixture")
			}
			entries, err := os.ReadDir(config.DataDir)
			if err != nil {
				t.Fatal(err)
			}
			if len(entries) != 1 || entries[0].Name() != geoCityDBFile {
				t.Fatalf("install left temporary files: %v", entries)
			}
			if GeoCityDBModifiedAt().IsZero() {
				t.Fatal("installed database has no modification time")
			}
		})
	}
}

func TestInstallGeoCityDBRejectsInvalidInputAndKeepsCurrentDatabase(t *testing.T) {
	tarWithoutDatabase := tarBytes(t, map[string][]byte{"README.txt": []byte("readme")})
	for _, tc := range []struct {
		name string
		data []byte
	}{
		{name: "invalid database", data: []byte("not a mmdb file")},
		{name: "xz", data: []byte{0xfd, 0x37, 0x7a, 0x58, 0x5a, 0x00, 0x01, 0x02}},
		{name: "zstd", data: []byte{0x28, 0xb5, 0x2f, 0xfd, 0x01, 0x02}},
		{name: "corrupt gzip", data: []byte{0x1f, 0x8b, 0x08, 0x00, 0x01}},
		{name: "zip without mmdb", data: zipBytes(t, map[string][]byte{"README.txt": []byte("readme")})},
		{name: "tar without mmdb", data: tarWithoutDatabase},
	} {
		t.Run(tc.name, func(t *testing.T) {
			t.Chdir(t.TempDir())
			if err := os.MkdirAll(config.DataDir, 0o755); err != nil {
				t.Fatal(err)
			}
			if err := os.WriteFile(GeoCityDBPath(), []byte("current"), 0o600); err != nil {
				t.Fatal(err)
			}
			if err := InstallGeoCityDB(bytes.NewReader(tc.data)); err == nil {
				t.Fatal("invalid input accepted")
			}
			current, err := os.ReadFile(GeoCityDBPath())
			if err != nil || string(current) != "current" {
				t.Fatalf("current database changed: %q %v", current, err)
			}
			entries, err := os.ReadDir(config.DataDir)
			if err != nil {
				t.Fatal(err)
			}
			if len(entries) != 1 || entries[0].Name() != geoCityDBFile {
				t.Fatalf("failed install left temporary files: %v", entries)
			}
		})
	}
}

func TestDownloadGeoCityDB(t *testing.T) {
	fixture := geoCityDBFixture(t)
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("User-Agent") != "CBCTF" {
			t.Errorf("User-Agent = %q", r.Header.Get("User-Agent"))
		}
		switch r.URL.Path {
		case "/GeoLite2-City.mmdb.gz":
			w.Write(gzipBytes(t, fixture))
		default:
			http.NotFound(w, r)
		}
	}))
	defer server.Close()

	t.Chdir(t.TempDir())
	if err := DownloadGeoCityDB(context.Background(), server.URL+"/GeoLite2-City.mmdb.gz"); err != nil {
		t.Fatalf("download: %v", err)
	}
	installed, err := os.ReadFile(GeoCityDBPath())
	if err != nil || !bytes.Equal(installed, fixture) {
		t.Fatalf("installed database does not match: %v", err)
	}
	if err := DownloadGeoCityDB(context.Background(), server.URL+"/missing"); err == nil || !strings.Contains(err.Error(), "404") {
		t.Fatalf("missing download error = %v", err)
	}
	current, err := os.ReadFile(GeoCityDBPath())
	if err != nil || !bytes.Equal(current, fixture) {
		t.Fatalf("failed download changed the current database: %v", err)
	}
}
