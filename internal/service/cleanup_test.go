package service

import (
	"testing"

	"gorm.io/gorm"

	"CBCTF/internal/db"
	"CBCTF/internal/model"
)

func TestStopVictimsForDeleteOnlyStopsActiveVictims(t *testing.T) {
	database := queryFailureDB(t)
	_ = database.Callback().Query().After("gorm:query").Register("test:cleanup_victims", func(tx *gorm.DB) {
		if dst, ok := tx.Statement.Dest.(*[]model.Victim); ok {
			*dst = []model.Victim{
				{ID: 1, Status: model.WaitingVictimStatus},
				{ID: 2, Status: model.PendingVictimStatus},
				{ID: 3, Status: model.RunningVictimStatus},
				{ID: 4, Status: model.TerminatingVictimStatus},
				{ID: 5, Status: model.StoppedVictimStatus},
			}
			tx.RowsAffected = 5
		}
	})
	var stopped []uint
	ret := stopVictimsForDelete(database, db.GetOptions{Conditions: map[string]any{"contest_id": 1}}, func(_ *gorm.DB, victim model.Victim) model.RetVal {
		stopped = append(stopped, victim.ID)
		return model.SuccessRetVal()
	})
	batch, ok := ret.Data.(*model.BatchResult)
	if !ret.OK || !ok || batch.Requested != 5 || batch.Succeeded != 3 || batch.Skipped != 2 || len(stopped) != 3 {
		t.Fatalf("unexpected stop batch: %v %+v stopped=%v", ret, batch, stopped)
	}
	for index, id := range []uint{1, 2, 3} {
		if stopped[index] != id {
			t.Fatalf("wrong victim stopped: %v", stopped)
		}
	}
}
