package utils

import (
	"strings"
	"testing"
)

func TestHashPasswordRoundTrip(t *testing.T) {
	hash, err := HashPassword("Passw0rd!")
	if err != nil {
		t.Fatal(err)
	}
	if !CompareHashAndPassword(hash, "Passw0rd!") {
		t.Error("the password must verify against its own hash")
	}
	if CompareHashAndPassword(hash, "Passw0rd?") {
		t.Error("a wrong password must not verify")
	}
}

func TestHashPasswordRejectsPasswordOver72Bytes(t *testing.T) {
	hash, err := HashPassword(strings.Repeat("a", 73))
	if err == nil {
		t.Fatal("bcrypt refuses a password over 72 bytes, so the caller must see an error")
	}
	if hash != "" {
		t.Errorf("hash = %q, want empty", hash)
	}
}
