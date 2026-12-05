package service

import (
	"context"
	"slices"
	"testing"

	"CBCTF/internal/model"
)

// IP 按顺序处理，decide 叫停后剩下的 IP 不再尝试。
func TestScanSharedIPsVisitsInOrderAndStops(t *testing.T) {
	database := queryFailureDB(t)
	byIP := map[string][]int{"10.0.0.3": {1}, "10.0.0.1": {1, 2}, "10.0.0.2": {1, 2}}
	var visited []string
	ret := scanSharedIPs(database, byIP, func(batch *model.BatchResult, ip string, rows []int) bool {
		visited = append(visited, ip)
		if len(rows) == 1 {
			batch.Skip(ip, "single")
			return true
		}
		batch.Success(ip, "created")
		return ip != "10.0.0.2"
	})

	batch, _ := ret.Data.(*model.BatchResult)
	if !slices.Equal(visited, []string{"10.0.0.1", "10.0.0.2"}) {
		t.Fatalf("visited %v", visited)
	}
	if ret.OK || batch == nil || batch.Status != "partial" || batch.Succeeded != 2 || batch.NotAttempted != 1 {
		t.Fatalf("batch after stop: %+v", batch)
	}
}

func TestScanSharedIPsStopsOnCancellation(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	database := queryFailureDB(t).WithContext(ctx)
	called := false
	ret := scanSharedIPs(database, map[string][]int{"10.0.0.1": {1, 2}}, func(*model.BatchResult, string, []int) bool {
		called = true
		return true
	})

	batch, _ := ret.Data.(*model.BatchResult)
	if called || batch == nil || batch.Status != "cancelled" {
		t.Fatalf("cancelled scan: called=%v batch=%+v", called, batch)
	}
}
