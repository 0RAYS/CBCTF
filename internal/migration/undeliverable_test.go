package migration

import (
	"testing"

	"CBCTF/internal/model"
)

func TestUndeliverableFlagIDs(t *testing.T) {
	template := model.ChallengeTemplate{
		Pods: []model.ChallengePodTemplate{
			{Containers: []model.ChallengeContainerTemplate{{Key: "guest", KubeVirt: true}}},
			{Containers: []model.ChallengeContainerTemplate{{Key: "web"}}},
		},
	}
	flags := []model.ChallengeFlag{
		{BaseModel: model.BaseModel{ID: 1}, Binding: model.FlagBinding{ContainerKey: "guest", Type: model.EnvFlagBindingType}},
		{BaseModel: model.BaseModel{ID: 2}, Binding: model.FlagBinding{ContainerKey: "guest", Type: model.FileFlagBindingType}},
		{BaseModel: model.BaseModel{ID: 3}, Binding: model.FlagBinding{ContainerKey: "guest", Type: model.CloudInitFileFlagBindingType}},
		{BaseModel: model.BaseModel{ID: 4}, Binding: model.FlagBinding{ContainerKey: "web", Type: model.EnvFlagBindingType}},
		{BaseModel: model.BaseModel{ID: 5}, Binding: model.FlagBinding{ContainerKey: "web", Type: model.FileFlagBindingType}},
		{BaseModel: model.BaseModel{ID: 6}, Binding: model.FlagBinding{ContainerKey: "web", Type: model.CloudInitFileFlagBindingType}},
		{BaseModel: model.BaseModel{ID: 7}, Binding: model.FlagBinding{ContainerKey: "web", Type: model.DeclaredFlagBindingType}},
		{BaseModel: model.BaseModel{ID: 8}, Binding: model.FlagBinding{ContainerKey: "gone", Type: model.EnvFlagBindingType}},
	}
	removed := undeliverableFlagIDs(template, flags)
	want := []uint{1, 2, 6}
	if len(removed) != len(want) {
		t.Fatalf("removed %v, expected %v", removed, want)
	}
	for i, id := range want {
		if removed[i] != id {
			t.Fatalf("removed %v, expected %v", removed, want)
		}
	}
}

func TestUndeliverableFlagIDsKeepsFlagsWithoutATemplate(t *testing.T) {
	flags := []model.ChallengeFlag{
		{BaseModel: model.BaseModel{ID: 1}, Binding: model.FlagBinding{ContainerKey: "web", Type: model.EnvFlagBindingType}},
	}
	if removed := undeliverableFlagIDs(model.ChallengeTemplate{}, flags); len(removed) != 0 {
		t.Fatalf("removed %v from a challenge without a template", removed)
	}
}
