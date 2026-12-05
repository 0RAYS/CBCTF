package log

import (
	"regexp"
	"runtime"
	"strings"
	"testing"
	"time"

	"github.com/sirupsen/logrus"
)

var ansi = regexp.MustCompile(`\x1b\[[0-9;]*m`)

func format(t *testing.T, level logrus.Level, message string, data logrus.Fields) string {
	t.Helper()
	entry := logrus.New().WithFields(data)
	entry.Level = level
	entry.Time = time.Date(2026, 1, 2, 3, 4, 5, 0, time.UTC)
	entry.Message = message
	raw, err := NewFormatter().Format(entry)
	if err != nil {
		t.Fatal(err)
	}
	return ansi.ReplaceAllString(string(raw), "")
}

func TestShortFile(t *testing.T) {
	cases := map[string]string{
		"/repo/internal/db/base.go:119": "db/base.go:119",
		`C:\repo\internal\db\base.go:7`: "db/base.go:7",
		"base.go:3":                     "base.go:3",
		"base.go":                       "base.go",
	}
	for input, want := range cases {
		if got := shortFile(input); got != want {
			t.Errorf("shortFile(%q) = %q, want %q", input, got, want)
		}
	}
}

func TestFormatDefaultEntry(t *testing.T) {
	entry := logrus.New().WithFields(logrus.Fields{"B": 2, "A": 1, "Type": DefaultLogType})
	entry.Level = logrus.InfoLevel
	entry.Time = time.Date(2026, 1, 2, 3, 4, 5, 0, time.UTC)
	entry.Message = "hello"
	entry.Caller = &runtime.Frame{File: "/repo/internal/db/base.go", Line: 119}
	raw, err := NewFormatter().Format(entry)
	if err != nil {
		t.Fatal(err)
	}
	line := ansi.ReplaceAllString(string(raw), "")
	want := regexp.MustCompile(`^LOG-info +2026-01-02 03:04:05 \+00:00 \| db/base\.go:119 +\| hello \| A=1 B=2\n$`)
	if !want.MatchString(line) {
		t.Fatalf("line %q does not match %s", line, want)
	}
}

func TestFormatMarksErrorsAndFallsBackToTheDefaultType(t *testing.T) {
	line := format(t, logrus.ErrorLevel, "broken", logrus.Fields{"Type": 7})
	if !strings.HasPrefix(line, "LOG-error") || !strings.Contains(line, "| unknown:0") || !strings.Contains(line, "[ERROR] broken") {
		t.Fatalf("line %q", line)
	}
	line = format(t, logrus.WarnLevel, "careful", nil)
	if strings.Contains(line, "[") || !strings.Contains(line, "careful") {
		t.Fatalf("a warning must not be marked as an error: %q", line)
	}
}

func TestFormatGinEntry(t *testing.T) {
	line := format(t, logrus.DebugLevel, "", logrus.Fields{
		"Type": GinLogType, "StatusCode": 200, "Method": "GET", "Latency": 1500 * time.Microsecond,
		"TraceID": "trace-1", "ClientIP": "192.0.2.1", "Path": "/api/contests",
	})
	want := regexp.MustCompile(`^GIN-debug +2026-01-02 03:04:05 \+00:00 \| trace-1 \| 200 \| +1\.5ms \| 192\.0\.2\.1 +\| GET +\| "/api/contests"\n$`)
	if !want.MatchString(line) {
		t.Fatalf("line %q does not match %s", line, want)
	}

	line = format(t, logrus.ErrorLevel, "panic recovered", logrus.Fields{"Type": GinLogType, "Stack": "frame one\nframe two"})
	if !strings.HasSuffix(line, "| panic recovered\nframe one\nframe two\n") {
		t.Fatalf("the stack must follow the message on its own lines: %q", line)
	}
}

func TestFormatTaskEntry(t *testing.T) {
	line := format(t, logrus.InfoLevel, "done", logrus.Fields{"Type": TaskLogType, "Queue": "victim"})
	want := regexp.MustCompile(`^TASK-info +2026-01-02 03:04:05 \+00:00 \| Async victim Task +\| done\n$`)
	if !want.MatchString(line) {
		t.Fatalf("line %q does not match %s", line, want)
	}
}

func TestFormatGormEntry(t *testing.T) {
	line := format(t, logrus.DebugLevel, "", logrus.Fields{
		"Type": GormLogType, "FileWithLineNum": "/repo/internal/db/base.go:119", "Rows": "3", "Duration": "1.2ms", "SQL": "SELECT 1",
	})
	want := regexp.MustCompile(`^GORM-debug +2026-01-02 03:04:05 \+00:00 \| db/base\.go:119 +\| 3 rows 1\.2ms \| SELECT 1\n$`)
	if !want.MatchString(line) {
		t.Fatalf("line %q does not match %s", line, want)
	}
}
