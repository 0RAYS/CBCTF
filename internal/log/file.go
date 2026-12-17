package log

import (
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"sync"
	"sync/atomic"

	"github.com/sirupsen/logrus"
)

// fileDateLayout names the archive file after the local calendar day of the entry.
const fileDateLayout = "2006-01-02"

var ansiSequence = regexp.MustCompile(`\x1b\[[0-9;]*m`)

// fileHook appends every log line to a per-day file under dir, so the history
// survives the bounded buckets of the Redis mirror.
type fileHook struct {
	dir       string
	formatter logrus.Formatter

	mu   sync.Mutex
	date string
	file *os.File

	failures atomic.Int64
}

var (
	mirror       *fileHook
	mirrorLogger *logrus.Logger
)

// AttachFile mirrors every log line into dir, one file per calendar day. A
// second call on the same logger is a no-op: a second hook would write every
// line twice.
func AttachFile(dir string) error {
	if mirror != nil && mirrorLogger == Logger {
		return nil
	}
	if mirror != nil {
		CloseFile()
	}
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return fmt.Errorf("create log directory %s: %w", dir, err)
	}
	hook := &fileHook{dir: dir, formatter: NewFormatter()}
	mirror, mirrorLogger = hook, Logger
	Logger.AddHook(hook)
	return nil
}

// CloseFile closes the open day file; the next log entry reopens it.
func CloseFile() {
	if mirror == nil {
		return
	}
	mirror.Close()
}

func (*fileHook) Levels() []logrus.Level {
	return logrus.AllLevels
}

func (h *fileHook) Fire(entry *logrus.Entry) error {
	line, err := h.formatter.Format(entry)
	if err != nil {
		return nil
	}
	plain := ansiSequence.ReplaceAll(line, nil)
	date := entry.Time.Format(fileDateLayout)

	h.mu.Lock()
	defer h.mu.Unlock()
	if h.file == nil || h.date != date {
		if err := h.open(date); err != nil {
			h.report(err)
			return nil
		}
	}
	if _, err := h.file.Write(plain); err != nil {
		h.report(err)
		h.close()
	}
	return nil
}

// open switches the hook to the file of date; the previous day stays on disk.
func (h *fileHook) open(date string) error {
	if err := os.MkdirAll(h.dir, 0o755); err != nil {
		return err
	}
	file, err := os.OpenFile(filepath.Join(h.dir, date+".log"), os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o644)
	if err != nil {
		return err
	}
	h.close()
	h.file, h.date = file, date
	return nil
}

func (h *fileHook) Close() {
	h.mu.Lock()
	defer h.mu.Unlock()
	h.close()
}

func (h *fileHook) close() {
	if h.file == nil {
		return
	}
	_ = h.file.Close()
	h.file = nil
}

// report keeps a full disk from flooding stderr with one line per log entry.
func (h *fileHook) report(err error) {
	count := h.failures.Add(1)
	if count == 1 || count%100 == 0 {
		_, _ = fmt.Fprintf(os.Stderr, "failed to write log to disk (%d failures): %v\n", count, err)
	}
}
