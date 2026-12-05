package main

import (
	"os"
	"strconv"
	"strings"
	"testing"
)

// A module of major version 2 or higher is imported through its /vN path. A
// requirement on the unversioned path carries a +incompatible version, which
// pins the module to the last release that predates the module system.
func TestModuleRequirementsUseVersionedPaths(t *testing.T) {
	raw, err := os.ReadFile("go.mod")
	if err != nil {
		t.Fatal(err)
	}
	for line := range strings.SplitSeq(string(raw), "\n") {
		fields := strings.Fields(line)
		if len(fields) < 2 || !strings.HasSuffix(fields[1], "+incompatible") {
			continue
		}
		major, _, _ := strings.Cut(strings.TrimPrefix(fields[1], "v"), ".")
		if version, err := strconv.Atoi(major); err == nil && version > 1 {
			t.Errorf("%s is required through its unversioned path (%s)", fields[0], fields[1])
		}
	}
}
