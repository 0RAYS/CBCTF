package model

import (
	"fmt"
	"strings"
	"time"
)

// The levels of a run log entry.
const (
	LogLevelInfo  = "info"
	LogLevelWarn  = "warn"
	LogLevelError = "error"
)

// The operations of a workload run that report their progress.
const (
	RunOperationStart = "start"
	RunOperationStop  = "stop"
)

// The kinds of the run logs. The kind is the prefix of the target, so a page
// can ask for the logs of one domain.
const (
	RunKindVictim    = "victim"
	RunKindTest      = "test"
	RunKindGenerator = "generator"
	RunKindImages    = "images"
)

// The sources of a run.
const (
	RunSourceManual    = "manual"
	RunSourceScheduled = "scheduled"
)

// RunLogEntry is one progress line of a run.
type RunLogEntry struct {
	Time    time.Time `json:"time"`
	Level   string    `json:"level"`
	Message string    `json:"message"`
}

// RunLog is the log of the latest run of one target and operation.
type RunLog struct {
	ID        string        `json:"id"`
	Target    string        `json:"target"`
	Kind      string        `json:"kind"`
	Operation string        `json:"operation"`
	Source    string        `json:"source"`
	StartedAt time.Time     `json:"started_at"`
	Running   bool          `json:"running"`
	Entries   []RunLogEntry `json:"entries"`
}

// RunLogKind returns the kind of a run log target. The kind is the prefix of
// the target, so a page can ask for the logs of one domain.
func RunLogKind(target string) string {
	if index := strings.Index(target, ":"); index > 0 {
		return target[:index]
	}
	return target
}

// VictimRunLogTarget returns the log target of one player victim.
func VictimRunLogTarget(victimID uint) string {
	return fmt.Sprintf("%s:%d", RunKindVictim, victimID)
}

// TestVictimRunLogTarget returns the log target of the test instance of one
// challenge. The test instance has no team, its log stays readable after the
// instance is gone.
func TestVictimRunLogTarget(challengeID uint) string {
	return fmt.Sprintf("%s:%d", RunKindTest, challengeID)
}

// GeneratorRunLogTarget returns the log target of one generator.
func GeneratorRunLogTarget(generatorID uint) string {
	return fmt.Sprintf("%s:%d", RunKindGenerator, generatorID)
}
