package redis

import (
	"testing"
	"time"

	"CBCTF/internal/model"
)

func TestRunLogRunningEndsWithTheLastTask(t *testing.T) {
	now := time.Now()
	if runLogRunning(0, now, now) {
		t.Fatal("a log without a task is not running")
	}
	if !runLogRunning(1, now, now) {
		t.Fatal("a log with a task is running")
	}
	if runLogRunning(1, now.Add(-runLogStaleAfter-time.Minute), now) {
		t.Fatal("a log that stopped reporting is not running")
	}
}

// The targets of the different domains keep their own logs.
func TestRunLogKeysKeepTheTargetsApart(t *testing.T) {
	victim := runLogKey("victim:12", model.RunOperationStart)
	test := runLogKey("test:12", model.RunOperationStart)
	generator := runLogKey("generator:12", model.RunOperationStart)
	stop := runLogKey("victim:12", model.RunOperationStop)
	if victim == test || victim == generator || victim == stop {
		t.Fatalf("the runs share a log: %s", victim)
	}
}

func TestRunLogMemberKeepsTheTargetAndTheOperation(t *testing.T) {
	target, operation, ok := parseRunLogMember(runLogMember("victim:12", model.RunOperationStop))
	if !ok {
		t.Fatal("a member of the index is not readable")
	}
	if target != "victim:12" || operation != model.RunOperationStop {
		t.Fatalf("member = %s %s", target, operation)
	}
	if _, _, ok := parseRunLogMember("victim:12"); ok {
		t.Fatal("a member without an operation is not readable")
	}
}

// The kind of a target is its prefix, so a page can ask for the logs of one
// domain.
func TestRunLogKindReadsThePrefixOfTheTarget(t *testing.T) {
	if kind := model.RunLogKind("victim:12"); kind != "victim" {
		t.Fatalf("kind = %s", kind)
	}
	if kind := model.RunLogKind(model.ImageScopeGlobal); kind != "images" {
		t.Fatalf("kind = %s", kind)
	}
}
