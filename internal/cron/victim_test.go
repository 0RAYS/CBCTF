package cron

import (
	"testing"
	"time"

	"CBCTF/internal/model"
)

func TestVictimExpiryRequiresRunning(t *testing.T) {
	now := time.Now()
	for _, status := range []string{model.WaitingVictimStatus, model.PendingVictimStatus, model.TerminatingVictimStatus, model.RunningVictimStatus} {
		victim := model.Victim{Status: status, Start: now.Add(-2 * time.Hour), Duration: time.Hour}
		if victimExpired(victim, now) != (status == model.RunningVictimStatus) {
			t.Fatal(status)
		}
	}
	if victimExpired(model.Victim{Status: model.RunningVictimStatus}, now) {
		t.Fatal("zero start must not expire")
	}
}
