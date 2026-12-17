package log

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/sirupsen/logrus"
)

func fileEntry(level logrus.Level, message string, at time.Time) *logrus.Entry {
	entry := logrus.New().WithFields(logrus.Fields{"Type": DefaultLogType})
	entry.Level = level
	entry.Time = at
	entry.Message = message
	return entry
}

// newFileHook releases the open file so the temporary directory can be removed.
func newFileHook(t *testing.T, dir string) *fileHook {
	t.Helper()
	hook := &fileHook{dir: dir, formatter: NewFormatter()}
	t.Cleanup(func() {
		hook.mu.Lock()
		defer hook.mu.Unlock()
		hook.close()
	})
	return hook
}

func readLogFile(t *testing.T, dir, name string) string {
	t.Helper()
	raw, err := os.ReadFile(filepath.Join(dir, name))
	if err != nil {
		t.Fatal(err)
	}
	return string(raw)
}

func TestFileHookSplitsByDay(t *testing.T) {
	dir := t.TempDir()
	hook := newFileHook(t, dir)
	first := time.Date(2026, 1, 2, 23, 59, 59, 0, time.Local)
	second := first.Add(2 * time.Second)

	if err := hook.Fire(fileEntry(logrus.InfoLevel, "before midnight", first)); err != nil {
		t.Fatal(err)
	}
	if err := hook.Fire(fileEntry(logrus.ErrorLevel, "after midnight", second)); err != nil {
		t.Fatal(err)
	}

	before := readLogFile(t, dir, "2026-01-02.log")
	if !strings.Contains(before, "before midnight") || strings.Contains(before, "after midnight") {
		t.Fatalf("2026-01-02.log = %q", before)
	}
	after := readLogFile(t, dir, "2026-01-03.log")
	if !strings.Contains(after, "after midnight") || strings.Contains(after, "before midnight") {
		t.Fatalf("2026-01-03.log = %q", after)
	}
	if strings.Contains(before+after, "\x1b") {
		t.Fatalf("the archive must not carry ANSI colors: %q %q", before, after)
	}
}

func TestFileHookAppendsToTheDayFile(t *testing.T) {
	dir := t.TempDir()
	hook := newFileHook(t, dir)
	at := time.Date(2026, 1, 2, 3, 4, 5, 0, time.Local)

	for _, message := range []string{"one", "two"} {
		if err := hook.Fire(fileEntry(logrus.InfoLevel, message, at)); err != nil {
			t.Fatal(err)
		}
	}

	entries, err := os.ReadDir(dir)
	if err != nil {
		t.Fatal(err)
	}
	if len(entries) != 1 {
		t.Fatalf("files = %d, want 1", len(entries))
	}
	content := readLogFile(t, dir, "2026-01-02.log")
	if lines := strings.Count(content, "\n"); lines != 2 {
		t.Fatalf("content = %q, want two lines", content)
	}
}

func TestFileHookSurvivesAnUnusableDirectory(t *testing.T) {
	root := t.TempDir()
	blocked := filepath.Join(root, "logs")
	if err := os.WriteFile(blocked, []byte("not a directory"), 0o644); err != nil {
		t.Fatal(err)
	}
	hook := newFileHook(t, blocked)

	if err := hook.Fire(fileEntry(logrus.InfoLevel, "dropped", time.Now())); err != nil {
		t.Fatal(err)
	}
	if hook.failures.Load() != 1 {
		t.Fatalf("failures = %d, want 1", hook.failures.Load())
	}
}

func TestFileHookCloseReopensOnNextEntry(t *testing.T) {
	dir := t.TempDir()
	hook := newFileHook(t, dir)
	at := time.Date(2026, 1, 2, 3, 4, 5, 0, time.Local)

	if err := hook.Fire(fileEntry(logrus.InfoLevel, "before close", at)); err != nil {
		t.Fatal(err)
	}
	hook.Close()
	if hook.file != nil {
		t.Fatal("Close left the day file open")
	}
	if err := hook.Fire(fileEntry(logrus.InfoLevel, "after close", at)); err != nil {
		t.Fatal(err)
	}
	content := readLogFile(t, dir, "2026-01-02.log")
	if !strings.Contains(content, "before close") || !strings.Contains(content, "after close") {
		t.Fatalf("content = %q", content)
	}
}

func TestAttachFileReattachesAfterLoggerReinit(t *testing.T) {
	previousLogger, previousMirror, previousMirrorLogger := Logger, mirror, mirrorLogger
	t.Cleanup(func() { Logger, mirror, mirrorLogger = previousLogger, previousMirror, previousMirrorLogger })
	Init()
	dir := t.TempDir()
	if err := AttachFile(dir); err != nil {
		t.Fatal(err)
	}
	Init()
	before := len(Logger.Hooks[logrus.InfoLevel])
	if err := AttachFile(dir); err != nil {
		t.Fatal(err)
	}
	if got := len(Logger.Hooks[logrus.InfoLevel]) - before; got != 1 {
		t.Fatalf("installed hooks = %d, want 1", got)
	}
}

func TestAttachFileInstallsOneHook(t *testing.T) {
	previousLogger, previousMirror, previousMirrorLogger := Logger, mirror, mirrorLogger
	t.Cleanup(func() { Logger, mirror, mirrorLogger = previousLogger, previousMirror, previousMirrorLogger })
	Init()
	before := len(Logger.Hooks[logrus.InfoLevel])
	for range 2 {
		if err := AttachFile(t.TempDir()); err != nil {
			t.Fatal(err)
		}
	}
	if got := len(Logger.Hooks[logrus.InfoLevel]) - before; got != 1 {
		t.Fatalf("installed hooks = %d, want 1", got)
	}
}
