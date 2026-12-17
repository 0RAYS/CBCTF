package k8s

import (
	"context"
	"database/sql"
	"testing"
	"time"

	corev1 "k8s.io/api/core/v1"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"

	"CBCTF/internal/model"
)

func TestVictimOwnersSeparateNetworkLifetime(t *testing.T) {
	useFakePods(t)
	workloads := withResourceOwner(context.Background(), metav1.OwnerReference{APIVersion: "v1", Kind: "ConfigMap", Name: "victim-7-workloads", UID: "workload-root"})
	network := withResourceOwner(context.Background(), metav1.OwnerReference{APIVersion: "v1", Kind: "ConfigMap", Name: "victim-7-network", UID: "network-root"})
	cm, ret := CreateConfigMap(workloads, CreateConfigMapOptions{Name: "files"})
	if !ret.OK {
		t.Fatal(ret)
	}
	pod, ret := CreatePod(workloads, CreatePodOptions{Name: "web", SubmitOnly: true})
	if !ret.OK {
		t.Fatal(ret)
	}
	policy, ret := CreateNetworkPolicy(network, CreateNetworkPolicyOptions{Name: "policy"})
	if !ret.OK {
		t.Fatal(ret)
	}
	for _, obj := range []metav1.Object{cm, pod, policy} {
		refs := obj.GetOwnerReferences()
		if len(refs) != 1 || refs[0].BlockOwnerDeletion == nil || !*refs[0].BlockOwnerDeletion {
			t.Fatalf("non-blocking owner on %s", obj.GetName())
		}
		want := "workload-root"
		if obj.GetName() == "policy" {
			want = "network-root"
		}
		if string(refs[0].UID) != want {
			t.Fatalf("wrong lifetime on %s: %+v", obj.GetName(), refs)
		}
	}
	if len(resourceOwners(context.Background())) != 0 {
		t.Fatal("owner leaked outside resource tree")
	}
}

func TestListVictimRootsKeepsChallengeIdentity(t *testing.T) {
	client := useFakePods(t)
	victim := model.Victim{ID: 7, ChallengeID: 9, UserID: sql.Null[uint]{V: 3, Valid: true}, TeamID: sql.Null[uint]{V: 4, Valid: true}, ContestID: sql.Null[uint]{V: 5, Valid: true}}
	root := &corev1.ConfigMap{
		ObjectMeta: metav1.ObjectMeta{
			Name:      "victim-7-workloads",
			Namespace: "test",
			Labels:    VictimLabels(victim, map[string]string{"cbctf.io/root": "workloads"}),
		},
		Data: map[string]string{"network_plan": "{}"},
	}
	if err := client.Tracker().Add(root); err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	victims, err := ListVictimRoots(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if len(victims) != 1 || victims[0].ID != 7 || victims[0].ChallengeID != 9 {
		t.Fatalf("unexpected roots: %+v", victims)
	}
	if !hasVictimIdentity(root.Labels, victims[0], map[string]string{"cbctf.io/root": "workloads"}) {
		t.Fatal("listed root no longer matches its victim identity")
	}
}
