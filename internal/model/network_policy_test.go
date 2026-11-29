package model

import (
	"testing"

	netv1 "k8s.io/api/networking/v1"
)

func TestResolveNetworkPolicyDefaultsToDeniedEgress(t *testing.T) {
	resolved := ResolveNetworkPolicy(nil, "web")
	if resolved.Internet {
		t.Fatal("default policy must deny internet egress")
	}
	if len(resolved.Peers) != 0 {
		t.Fatalf("default policy must not allow peers: %v", resolved.Peers)
	}
}

func TestResolveNetworkPolicyKeepsCIDRBlocks(t *testing.T) {
	policies := NetworkPolicies{{
		Service: "web",
		From:    []*netv1.IPBlock{{CIDR: "10.1.0.0/24"}},
		To:      []*netv1.IPBlock{{CIDR: "0.0.0.0/0"}},
	}}
	resolved := ResolveNetworkPolicy(policies, "web")
	if resolved.Internet {
		t.Fatal("entry without allow_internet must not enable internet egress")
	}
	if len(resolved.To) != 1 || len(resolved.From) != 1 {
		t.Fatalf("blocks must be preserved: %+v", resolved)
	}
}

func TestResolveNetworkPolicyScopesEntriesPerService(t *testing.T) {
	policies := NetworkPolicies{
		{Service: "web", AllowInternet: true, Peers: []string{"db"}},
		{Service: "db"},
	}
	web := ResolveNetworkPolicy(policies, "web")
	if !web.Internet {
		t.Fatalf("unexpected web policy: %+v", web)
	}
	if len(web.Peers) != 1 || web.Peers[0] != "db" {
		t.Fatalf("unexpected web peers: %v", web.Peers)
	}
	db := ResolveNetworkPolicy(policies, "db")
	if db.Internet {
		t.Fatal("db entry must not inherit internet egress from web")
	}
	if len(db.Peers) != 1 || db.Peers[0] != "web" {
		t.Fatalf("peer relation must be symmetric: %v", db.Peers)
	}
}

func TestResolveNetworkPolicyAggregatesSharedPodEntries(t *testing.T) {
	policies := NetworkPolicies{
		{Service: "web", AllowInternet: true},
		{Service: "db", EgressCIDRs: []string{"10.1.0.0/24"}},
	}
	shared := ResolveNetworkPolicy(policies, "")
	if !shared.Internet {
		t.Fatal("shared pod must inherit internet egress from any entry")
	}
	if len(shared.CIDRs) != 1 || shared.CIDRs[0] != "10.1.0.0/24" {
		t.Fatalf("unexpected shared egress ranges: %v", shared.CIDRs)
	}
}
