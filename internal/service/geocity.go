package service

import (
	"archive/tar"
	"archive/zip"
	"bytes"
	"compress/bzip2"
	"compress/gzip"
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/oschwald/geoip2-golang/v2"

	"CBCTF/internal/config"
)

const (
	geoCityDBFile             = "GeoLite2-City.mmdb"
	maxGeoCityDBSize    int64 = 512 << 20
	maxGeoCityDBArchive       = 2
)

var (
	geoCityDBMu     sync.Mutex
	geoCityDBClient = &http.Client{Timeout: 10 * time.Minute}
)

// GeoCityDBPath returns the location of the live GeoLite2-City database.
func GeoCityDBPath() string {
	return filepath.Join(config.DataDir, geoCityDBFile)
}

// GeoCityDBModifiedAt returns the last install time, or the zero time when the database is absent.
func GeoCityDBModifiedAt() time.Time {
	info, err := os.Stat(GeoCityDBPath())
	if err != nil {
		return time.Time{}
	}
	return info.ModTime().UTC()
}

// DownloadGeoCityDB fetches a GeoLite2-City database and installs it.
func DownloadGeoCityDB(ctx context.Context, source string) error {
	request, err := http.NewRequestWithContext(ctx, http.MethodGet, source, nil)
	if err != nil {
		return fmt.Errorf("download GeoCityDB: %w", err)
	}
	request.Header.Set("User-Agent", "CBCTF")
	response, err := geoCityDBClient.Do(request)
	if err != nil {
		return fmt.Errorf("download GeoCityDB: %w", err)
	}
	defer func() { _ = response.Body.Close() }()
	if response.StatusCode < http.StatusOK || response.StatusCode >= http.StatusMultipleChoices {
		return fmt.Errorf("download GeoCityDB: unexpected status %s", response.Status)
	}
	return InstallGeoCityDB(response.Body)
}

// InstallGeoCityDB validates the content and atomically replaces the live database.
// It accepts a raw mmdb file or gzip, zip, tar, and bzip2 archives, including tar.gz.
func InstallGeoCityDB(source io.Reader) error {
	geoCityDBMu.Lock()
	defer geoCityDBMu.Unlock()
	if err := os.MkdirAll(config.DataDir, 0o755); err != nil {
		return err
	}
	var temps []string
	defer func() {
		for _, path := range temps {
			_ = os.Remove(path)
		}
	}()
	newTemp := func() (*os.File, error) {
		file, err := os.CreateTemp(config.DataDir, "."+geoCityDBFile+".*")
		if err != nil {
			return nil, err
		}
		temps = append(temps, file.Name())
		return file, nil
	}

	downloaded, err := newTemp()
	if err != nil {
		return err
	}
	copyErr := copyGeoCityDB(downloaded, source, maxGeoCityDBSize)
	closeErr := downloaded.Close()
	if copyErr != nil {
		return copyErr
	}
	if closeErr != nil {
		return closeErr
	}

	candidate, err := unpackGeoCityDB(downloaded.Name(), newTemp, 0)
	if err != nil {
		return err
	}
	reader, err := geoip2.Open(candidate)
	if err != nil {
		return err
	}
	if err = reader.Close(); err != nil {
		return err
	}
	if err = os.Chmod(candidate, 0o644); err != nil {
		return err
	}
	return os.Rename(candidate, GeoCityDBPath())
}

func unpackGeoCityDB(path string, newTemp func() (*os.File, error), depth int) (string, error) {
	if depth > maxGeoCityDBArchive {
		return "", errors.New("GeoCityDB archive is nested too deeply")
	}
	header, err := readGeoCityDBHeader(path)
	if err != nil {
		return "", err
	}
	switch {
	case bytes.HasPrefix(header, []byte{0x1f, 0x8b}):
		return unpackGeoCityDBGzip(path, newTemp, depth)
	case bytes.HasPrefix(header, []byte("BZh")):
		return unpackGeoCityDBBzip2(path, newTemp, depth)
	case isZipHeader(header):
		return unpackGeoCityDBZip(path, newTemp, depth)
	case isTarHeader(header):
		return unpackGeoCityDBTar(path, newTemp, depth)
	case bytes.HasPrefix(header, []byte{0xfd, 0x37, 0x7a, 0x58, 0x5a, 0x00}):
		return "", errors.New("GeoCityDB xz archives are not supported")
	case bytes.HasPrefix(header, []byte{0x28, 0xb5, 0x2f, 0xfd}):
		return "", errors.New("GeoCityDB zstd archives are not supported")
	default:
		return path, nil
	}
}

func readGeoCityDBHeader(path string) ([]byte, error) {
	file, err := os.Open(path)
	if err != nil {
		return nil, err
	}
	defer func() { _ = file.Close() }()
	header := make([]byte, 512)
	n, err := io.ReadFull(file, header)
	if err != nil && !errors.Is(err, io.EOF) && !errors.Is(err, io.ErrUnexpectedEOF) {
		return nil, err
	}
	return header[:n], nil
}

func isZipHeader(header []byte) bool {
	return bytes.HasPrefix(header, []byte("PK\x03\x04")) || bytes.HasPrefix(header, []byte("PK\x05\x06"))
}

func isTarHeader(header []byte) bool {
	return len(header) >= 512 && string(header[257:262]) == "ustar"
}

func unpackGeoCityDBGzip(path string, newTemp func() (*os.File, error), depth int) (string, error) {
	file, err := os.Open(path)
	if err != nil {
		return "", err
	}
	defer func() { _ = file.Close() }()
	reader, err := gzip.NewReader(file)
	if err != nil {
		return "", err
	}
	extracted, err := writeGeoCityDBTemp(newTemp, reader)
	closeErr := reader.Close()
	if err != nil {
		return "", err
	}
	if closeErr != nil {
		return "", closeErr
	}
	return unpackGeoCityDB(extracted, newTemp, depth+1)
}

func unpackGeoCityDBBzip2(path string, newTemp func() (*os.File, error), depth int) (string, error) {
	file, err := os.Open(path)
	if err != nil {
		return "", err
	}
	defer func() { _ = file.Close() }()
	extracted, err := writeGeoCityDBTemp(newTemp, bzip2.NewReader(file))
	if err != nil {
		return "", err
	}
	return unpackGeoCityDB(extracted, newTemp, depth+1)
}

func unpackGeoCityDBZip(path string, newTemp func() (*os.File, error), depth int) (string, error) {
	archive, err := zip.OpenReader(path)
	if err != nil {
		return "", err
	}
	defer func() { _ = archive.Close() }()
	var chosen *zip.File
	for _, file := range archive.File {
		if file.FileInfo().IsDir() {
			continue
		}
		base := strings.ToLower(filepath.Base(file.Name))
		if base == strings.ToLower(geoCityDBFile) {
			chosen = file
			break
		}
		if chosen == nil && strings.HasSuffix(base, ".mmdb") {
			chosen = file
		}
	}
	if chosen == nil {
		return "", errors.New("GeoCityDB archive contains no .mmdb file")
	}
	if chosen.UncompressedSize64 > uint64(maxGeoCityDBSize) {
		return "", fmt.Errorf("GeoCityDB exceeds the %d byte limit", maxGeoCityDBSize)
	}
	reader, err := chosen.Open()
	if err != nil {
		return "", err
	}
	extracted, copyErr := writeGeoCityDBTemp(newTemp, reader)
	closeErr := reader.Close()
	if copyErr != nil {
		return "", copyErr
	}
	if closeErr != nil {
		return "", closeErr
	}
	return unpackGeoCityDB(extracted, newTemp, depth+1)
}

func unpackGeoCityDBTar(path string, newTemp func() (*os.File, error), depth int) (string, error) {
	name, size, err := findGeoCityDBTarEntry(path)
	if err != nil {
		return "", err
	}
	if size > maxGeoCityDBSize {
		return "", fmt.Errorf("GeoCityDB exceeds the %d byte limit", maxGeoCityDBSize)
	}
	file, err := os.Open(path)
	if err != nil {
		return "", err
	}
	defer func() { _ = file.Close() }()
	reader := tar.NewReader(file)
	for {
		header, err := reader.Next()
		if errors.Is(err, io.EOF) {
			return "", errors.New("GeoCityDB archive contains no .mmdb file")
		}
		if err != nil {
			return "", err
		}
		if header.Typeflag != tar.TypeReg && header.Typeflag != tar.TypeRegA {
			continue
		}
		if header.Name != name {
			continue
		}
		extracted, err := writeGeoCityDBTemp(newTemp, reader)
		if err != nil {
			return "", err
		}
		return unpackGeoCityDB(extracted, newTemp, depth+1)
	}
}

func findGeoCityDBTarEntry(path string) (string, int64, error) {
	file, err := os.Open(path)
	if err != nil {
		return "", 0, err
	}
	defer func() { _ = file.Close() }()
	reader := tar.NewReader(file)
	var fallbackName string
	var fallbackSize int64
	preferred := strings.ToLower(geoCityDBFile)
	for {
		header, err := reader.Next()
		if errors.Is(err, io.EOF) {
			break
		}
		if err != nil {
			return "", 0, err
		}
		if header.Typeflag != tar.TypeReg && header.Typeflag != tar.TypeRegA {
			continue
		}
		base := strings.ToLower(filepath.Base(header.Name))
		if base == preferred {
			return header.Name, header.Size, nil
		}
		if fallbackName == "" && strings.HasSuffix(base, ".mmdb") {
			fallbackName, fallbackSize = header.Name, header.Size
		}
	}
	if fallbackName == "" {
		return "", 0, errors.New("GeoCityDB archive contains no .mmdb file")
	}
	return fallbackName, fallbackSize, nil
}

func writeGeoCityDBTemp(newTemp func() (*os.File, error), source io.Reader) (string, error) {
	file, err := newTemp()
	if err != nil {
		return "", err
	}
	copyErr := copyGeoCityDB(file, source, maxGeoCityDBSize)
	closeErr := file.Close()
	if copyErr != nil {
		return "", copyErr
	}
	if closeErr != nil {
		return "", closeErr
	}
	return file.Name(), nil
}

func copyGeoCityDB(dst io.Writer, src io.Reader, limit int64) error {
	written, err := io.Copy(dst, io.LimitReader(src, limit+1))
	if err != nil {
		return err
	}
	if written > limit {
		return fmt.Errorf("GeoCityDB exceeds the %d byte limit", limit)
	}
	return nil
}
