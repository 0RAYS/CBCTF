package model

import (
	"database/sql/driver"
	"encoding/json"
	"reflect"
	"testing"

	netv1 "k8s.io/api/networking/v1"
)

func jsonBytes(t *testing.T, value driver.Value) []byte {
	t.Helper()
	data, ok := value.([]byte)
	if !ok {
		t.Fatalf("Value() = %T, want []byte", value)
	}
	return data
}

func TestNetworksValueDoesNotMutateReceiver(t *testing.T) {
	original := Networks{
		{
			Definition: NetworkDefinition{Name: "lan", CIDR: "10.0.0.0/24", Gateway: "10.0.0.1"},
			Attachment: NetworkAttachment{Name: "lan", IP: "10.0.0.2"},
		},
		{
			Definition: NetworkDefinition{Name: "invalid", CIDR: "not-a-cidr", Gateway: "10.0.0.1"},
			Attachment: NetworkAttachment{Name: "invalid", IP: "10.0.0.2"},
		},
	}
	before := append(Networks(nil), original...)

	raw, err := original.Value()
	if err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(original, before) {
		t.Fatalf("Value mutated receiver: %+v, want %+v", original, before)
	}
	var kept Networks
	if err = json.Unmarshal(jsonBytes(t, raw), &kept); err != nil {
		t.Fatal(err)
	}
	if len(kept) != 1 || kept[0].Attachment.Name != "lan" {
		t.Fatalf("kept = %+v", kept)
	}
}

func TestExposesValueDoesNotMutateReceiver(t *testing.T) {
	original := Exposes{{Port: 80}, {Port: -1}, {Port: 70000}}
	before := append(Exposes(nil), original...)

	raw, err := original.Value()
	if err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(original, before) {
		t.Fatalf("Value mutated receiver: %+v, want %+v", original, before)
	}
	var kept Exposes
	if err = json.Unmarshal(jsonBytes(t, raw), &kept); err != nil {
		t.Fatal(err)
	}
	if len(kept) != 1 || kept[0].Port != 80 {
		t.Fatalf("kept = %+v", kept)
	}
}

func TestNetworkPoliciesValueDoesNotMutateReceiver(t *testing.T) {
	except := []string{"10.0.0.5/32", "not-a-cidr", "192.168.1.0/24"}
	original := NetworkPolicies{{
		Service:       "web",
		EgressCIDRs:   []string{"10.0.0.0/24", "bad"},
		Peers:         []string{"db", ""},
		From:          []*netv1.IPBlock{{CIDR: "10.0.0.0/24", Except: except}, {CIDR: "bad"}},
		To:            []*netv1.IPBlock{{CIDR: "0.0.0.0/0"}},
		AllowInternet: true,
	}}
	before := original.DeepCopy()

	raw, err := original.Value()
	if err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(original, before) {
		t.Fatalf("Value mutated receiver: %+v, want %+v", original, before)
	}
	if !reflect.DeepEqual(except, []string{"10.0.0.5/32", "not-a-cidr", "192.168.1.0/24"}) {
		t.Fatalf("Value mutated except: %v", except)
	}
	var kept NetworkPolicies
	if err = json.Unmarshal(jsonBytes(t, raw), &kept); err != nil {
		t.Fatal(err)
	}
	if len(kept) != 1 || len(kept[0].From) != 1 || !reflect.DeepEqual(kept[0].From[0].Except, []string{"10.0.0.5/32"}) ||
		len(kept[0].EgressCIDRs) != 1 || len(kept[0].Peers) != 1 || len(kept[0].To) != 1 {
		t.Fatalf("kept = %+v", kept)
	}
}
