package generator

import (
	"encoding/json"
	"os/exec"
	"path/filepath"
	"runtime"
	"testing"
)

// TestExampleGeneratorDecodesEncodedFlags 保证示例生成器按平台约定解码两层 base64。
func TestExampleGeneratorDecodesEncodedFlags(t *testing.T) {
	python, err := exec.LookPath("python3")
	if err != nil {
		python, err = exec.LookPath("python")
	}
	if err != nil {
		t.Skip("python is not installed")
	}
	if runtime.GOOS == "windows" && filepath.Base(python) == "python3.exe" {
		t.Skip("the Windows python3 alias is the Microsoft Store stub")
	}
	dir, err := filepath.Abs(filepath.Join("..", "..", "example", "dynamic", "files"))
	if err != nil {
		t.Fatal(err)
	}
	script := "import json, sys; sys.path.insert(0, sys.argv[1]); import generator; " +
		"print(json.dumps([flag.decode() for flag in generator.decode_flags(sys.argv[2])]))"
	flags := []string{"flag{test}", "static{other}"}
	output, err := exec.Command(python, "-B", "-c", script, dir, EncodeFlags(flags)).CombinedOutput()
	if err != nil {
		t.Fatalf("example generator failed: %v: %s", err, output)
	}
	var decoded []string
	if err := json.Unmarshal(output, &decoded); err != nil {
		t.Fatalf("example generator output %q: %v", output, err)
	}
	if len(decoded) != len(flags) {
		t.Fatalf("decoded %q, want %q", decoded, flags)
	}
	for i, flag := range flags {
		if decoded[i] != flag {
			t.Fatalf("decoded %q, want %q", decoded, flags)
		}
	}
}
