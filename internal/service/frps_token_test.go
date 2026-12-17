package service

import (
	"testing"

	"CBCTF/internal/config"
)

func TestResolveFrpsTokens(t *testing.T) {
	existing := []config.FrpsConfig{
		{Host: "old.example.com", Port: 7000, Token: "old-token"},
	}
	servers := []config.FrpsConfig{
		{Host: "new.example.com", Port: 7000, Token: ""},
		{Host: "old.example.com", Port: 7000, Token: ""},
		{Host: "keep.example.com", Port: 7001, Token: "new-token"},
		{Host: "old.example.com", Port: 7000, Token: "", ClearToken: true},
	}
	resolved := resolveFrpsTokens(servers, existing)
	if resolved[0].Token != "" {
		t.Fatalf("new server inherited another token: %+v", resolved[0])
	}
	if resolved[1].Token != "old-token" {
		t.Fatalf("unchanged server lost its token: %+v", resolved[1])
	}
	if resolved[2].Token != "new-token" {
		t.Fatalf("entered token was replaced: %+v", resolved[2])
	}
	if resolved[3].Token != "" || resolved[3].ClearToken {
		t.Fatalf("token was not cleared: %+v", resolved[3])
	}
	if servers[0].ClearToken || resolved[0].Token != servers[0].Token {
		t.Fatalf("input was mutated: %+v", servers)
	}
}
