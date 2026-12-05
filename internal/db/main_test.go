package db

import (
	"os"
	"testing"

	"CBCTF/internal/log"
)

// A failing query logs a warning; without a logger that warning panics and hides the failure.
func TestMain(m *testing.M) {
	log.Init()
	os.Exit(m.Run())
}
