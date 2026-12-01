package model

import (
	"testing"
)

func TestNewChallengeFlagCarriesCanonicalScoringDefaults(t *testing.T) {
	binding := FlagBinding{PodKey: "web", ContainerKey: "web", Type: EnvFlagBindingType, Target: "FLAG"}
	flag := NewChallengeFlag(7, "uuid{}", binding)

	if flag.ChallengeID != 7 || flag.Value != "uuid{}" || flag.Binding != binding {
		t.Fatalf("identity: %+v", flag)
	}
	if flag.Generation != 1 || !flag.Active {
		t.Fatalf("generation: %+v", flag)
	}
	if flag.Score != DefaultFlagScore || flag.CurrentScore != DefaultFlagScore {
		t.Fatalf("score: %+v", flag)
	}
	if flag.Decay != DefaultFlagDecay || flag.MinScore != DefaultFlagMinScore {
		t.Fatalf("decay: %+v", flag)
	}
	if flag.ScoreType != StaticScoreType {
		t.Fatalf("score type: %+v", flag)
	}
	if flag.Last.IsZero() {
		t.Fatal("last must be set")
	}
}
