package model

import (
	"database/sql"
	"testing"
)

func TestVictimRunLogTargetKeepsTheTestInstanceByItsChallenge(t *testing.T) {
	player := Victim{BaseModel: BaseModel{ID: 12}, TeamID: sql.Null[uint]{V: 3, Valid: true}, ChallengeID: 7}
	if target := player.RunLogTarget(); target != "victim:12" {
		t.Fatalf("the target of a player victim is %s", target)
	}
	test := Victim{BaseModel: BaseModel{ID: 13}, ChallengeID: 7}
	if target := test.RunLogTarget(); target != "test:7" {
		t.Fatalf("the target of a test instance is %s", target)
	}
}

func TestGeneratorRunLogTargetNamesTheGenerator(t *testing.T) {
	generator := Generator{BaseModel: BaseModel{ID: 5}}
	if target := generator.RunLogTarget(); target != "generator:5" {
		t.Fatalf("the target of a generator is %s", target)
	}
}
