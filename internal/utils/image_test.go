package utils

import (
	"image"
	"image/color"
	"image/gif"
	"image/png"
	"os"
	"path/filepath"
	"testing"
)

func writeTestPNG(t *testing.T, path string, width, height int) {
	t.Helper()
	img := image.NewRGBA(image.Rect(0, 0, width, height))
	for x := range width {
		for y := range height {
			img.Set(x, y, color.RGBA{R: uint8(x), G: uint8(y), B: 0x40, A: 0xff})
		}
	}
	file, err := os.Create(path)
	if err != nil {
		t.Fatalf("create image: %v", err)
	}
	if err := png.Encode(file, img); err != nil {
		t.Fatalf("encode image: %v", err)
	}
	if err := file.Close(); err != nil {
		t.Fatalf("close image: %v", err)
	}
}

func writeTestGIF(t *testing.T, path string, width, height int) {
	t.Helper()
	img := image.NewPaletted(image.Rect(0, 0, width, height), color.Palette{color.Black, color.White})
	file, err := os.Create(path)
	if err != nil {
		t.Fatalf("create gif: %v", err)
	}
	if err := gif.EncodeAll(file, &gif.GIF{Image: []*image.Paletted{img}, Delay: []int{10}, Config: image.Config{
		ColorModel: img.Palette,
		Width:      width,
		Height:     height,
	}}); err != nil {
		t.Fatalf("encode gif: %v", err)
	}
	if err := file.Close(); err != nil {
		t.Fatalf("close gif: %v", err)
	}
}

func assertNoLeftovers(t *testing.T, dir, path string) {
	t.Helper()
	entries, err := os.ReadDir(dir)
	if err != nil {
		t.Fatalf("read dir: %v", err)
	}
	for _, entry := range entries {
		if entry.Name() != filepath.Base(path) {
			t.Fatalf("resize left %s behind", entry.Name())
		}
	}
}

func TestResizePictureReplacesOriginalWithoutLeftovers(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "picture.png")
	writeTestPNG(t, path, 40, 20)

	if err := ResizePicture(path, 10, 10); err != nil {
		t.Fatalf("resize picture: %v", err)
	}
	assertNoLeftovers(t, dir, path)

	file, err := os.Open(path)
	if err != nil {
		t.Fatalf("open resized picture: %v", err)
	}
	defer func() { _ = file.Close() }()
	img, err := png.Decode(file)
	if err != nil {
		t.Fatalf("decode resized picture: %v", err)
	}
	if bounds := img.Bounds(); bounds.Dx() != 20 || bounds.Dy() != 10 {
		t.Fatalf("unexpected resized size: %v", bounds)
	}
}

func TestResizeGIFReplacesOriginalWithoutLeftovers(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "picture.gif")
	writeTestGIF(t, path, 40, 20)

	if err := ResizePicture(path, 10, 10); err != nil {
		t.Fatalf("resize gif: %v", err)
	}
	assertNoLeftovers(t, dir, path)
}

func TestResizePictureKeepsOriginalWhenEncodingFails(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "picture.bmp")
	writeTestPNG(t, path, 40, 20)
	original, err := os.ReadFile(path)
	if err != nil {
		t.Fatalf("read original: %v", err)
	}

	if err := ResizePicture(path, 10, 10); err == nil {
		t.Fatal("an unsupported format must fail")
	}
	current, err := os.ReadFile(path)
	if err != nil {
		t.Fatalf("read picture after the failed resize: %v", err)
	}
	if string(current) != string(original) {
		t.Fatal("a failed resize must leave the original untouched")
	}
	assertNoLeftovers(t, dir, path)
}
