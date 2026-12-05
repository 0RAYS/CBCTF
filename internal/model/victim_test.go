package model

import (
	"encoding/json"
	"testing"
)

func TestVPCValueTrimsACopy(t *testing.T) {
	vpc := VPC{Name: "vpc", Subnets: []*Subnet{
		{Name: "good", CIDRBlock: "10.0.0.0/24", Gateway: "10.0.0.1", ExcludeIps: []string{"10.0.0.5", "10.0.1.5"}},
		{Name: "bad", CIDRBlock: "not-a-cidr", Gateway: "10.0.0.1"},
		nil,
	}}
	value, err := vpc.Value()
	if err != nil {
		t.Fatal(err)
	}
	var stored VPC
	if err = json.Unmarshal(value.([]byte), &stored); err != nil {
		t.Fatal(err)
	}
	if len(stored.Subnets) != 1 || len(stored.Subnets[0].ExcludeIps) != 1 {
		t.Fatalf("stored subnets: %+v", stored.Subnets)
	}
	if len(vpc.Subnets) != 3 || vpc.Subnets[1] == nil || vpc.Subnets[1].Name != "bad" {
		t.Fatalf("the caller's subnets were trimmed in place: %+v", vpc.Subnets)
	}
	if len(vpc.Subnets[0].ExcludeIps) != 2 {
		t.Fatalf("the caller's excluded ips were trimmed in place: %+v", vpc.Subnets[0].ExcludeIps)
	}
}

func TestEndpointsValueTrimsACopy(t *testing.T) {
	endpoints := Endpoints{
		{Name: "good", IP: "10.0.0.2", Protocol: "tcp", Port: 80},
		{Name: "bad", IP: "", Protocol: "tcp", Port: 80},
	}
	value, err := endpoints.Value()
	if err != nil {
		t.Fatal(err)
	}
	var stored Endpoints
	if err = json.Unmarshal(value.([]byte), &stored); err != nil {
		t.Fatal(err)
	}
	if len(stored) != 1 || stored[0].Name != "good" {
		t.Fatalf("stored endpoints: %+v", stored)
	}
	if len(endpoints) != 2 || endpoints[1].Name != "bad" {
		t.Fatalf("the caller's endpoints were trimmed in place: %+v", endpoints)
	}
}
