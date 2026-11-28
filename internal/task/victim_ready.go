package task

import (
	"context"
	"errors"
	"fmt"
	"time"

	"CBCTF/internal/db"
	"CBCTF/internal/i18n"
	"CBCTF/internal/k8s"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
	"CBCTF/internal/prometheus"
)

var readinessCancel context.CancelFunc
var readinessDone chan struct{}

func startReadinessController() {
	ctx, cancel := context.WithCancel(context.Background())
	readinessCancel, readinessDone = cancel, make(chan struct{})
	go func() {
		defer close(readinessDone)
		ticker := time.NewTicker(time.Second)
		defer ticker.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
			}
			victims, _, ret := db.InitVictimRepo(db.TaskDB.WithContext(ctx)).List(-1, -1, db.GetOptions{
				Conditions: map[string]any{"status": model.PendingVictimStatus},
			})
			if !ret.OK {
				log.Logger.Warningf("List pending victims failed: %v", ret)
				continue
			}
			for _, victim := range victims {
				checkCtx, cancel := context.WithTimeout(ctx, 5*time.Second)
				err := db.TryWithWorkloadLock(checkCtx, db.WorkloadLockDB, "victim", victim.ID, func() error {
					return reconcileVictim(checkCtx, victim.ID)
				})
				if err != nil && checkCtx.Err() == nil {
					log.Logger.Warningf("Reconcile victim %d: %v", victim.ID, err)
				}
				cancel()
			}
		}
	}()
}

func reconcileVictim(ctx context.Context, id uint) error {
	repo := db.InitVictimRepo(db.TaskDB.WithContext(ctx))
	victim, ret := repo.GetByID(id, db.GetOptions{Preloads: map[string]db.GetOptions{"Pods": {}}})
	if !ret.OK {
		if ret.Msg == i18n.Model.NotFound {
			return nil
		}
		return fmt.Errorf("read victim readiness: %w", ret.AsError())
	}
	if victim.Status != model.PendingVictimStatus {
		return nil
	}
	ready, err := k8s.VictimReady(ctx, &victim)
	expired := time.Now().After(victim.Resources.ReadyDeadline)
	if ctx.Err() != nil {
		return ctx.Err()
	}
	if err != nil && !shouldStopUnreadyVictim(expired, err) {
		prometheus.RecordK8sOperationError("victim_ready")
		return fmt.Errorf("read victim readiness (will retry): %w", err)
	}
	if shouldStopUnreadyVictim(expired, err) {
		log.Logger.Warningf("Victim readiness failed: victim_id=%d expired=%t error=%v", id, expired, err)
		if expired {
			prometheus.RecordVictimReadinessFailure("expired")
		} else {
			prometheus.RecordVictimReadinessFailure("startup_error")
		}
		prometheus.RecordVictimLifecycle(time.Since(victim.CreatedAt).Seconds(), false)
		// Queue under the same workload lock before changing status. A crash in
		// between leaves either a retryable pending record or durable cleanup.
		if err := EnqueueStopVictimTask(victim); err != nil {
			return err
		}
		ret = repo.UpdateIfStatus(id, model.PendingVictimStatus, db.UpdateVictimOptions{Status: new(model.TerminatingVictimStatus)})
		if !ret.OK {
			return fmt.Errorf("mark terminating: %w", ret.AsError())
		}
		return nil
	}
	if !ready {
		return nil
	}
	ret = repo.UpdateIfStatus(id, model.PendingVictimStatus, db.UpdateVictimOptions{
		Status:           new(model.RunningVictimStatus),
		Start:            new(time.Now()),
		Endpoints:        &victim.Endpoints,
		ExposedEndpoints: &victim.ExposedEndpoints,
	})
	if !ret.OK {
		return fmt.Errorf("mark running: %w", ret.AsError())
	}
	prometheus.RecordVictimTransition("ready", true)
	prometheus.RecordVictimLifecycle(time.Since(victim.CreatedAt).Seconds(), true)
	log.Logger.Infof("Victim is running: victim_id=%d", id)
	// 租出的靶场实例在就绪后才有网关,选手要等的就是这一步。
	// 题库里的测试实例没有队伍,归属人就是发起测试的管理员。
	if victim.IsRange() && (victim.TeamID.Valid || victim.UserID.Valid) {
		if _, err := EnqueueRangeGatewayTask(victim); err != nil {
			return fmt.Errorf("enqueue range gateway failed: %w", err)
		}
	}
	return nil
}

func shouldStopUnreadyVictim(expired bool, err error) bool {
	var terminal *k8s.StartupFailure
	return expired || errors.As(err, &terminal)
}
