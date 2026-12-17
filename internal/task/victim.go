package task

import (
	"context"
	"fmt"
	"time"

	"github.com/hibiken/asynq"

	"CBCTF/internal/config"
	"CBCTF/internal/db"
	"CBCTF/internal/i18n"
	"CBCTF/internal/k8s"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
	"CBCTF/internal/prometheus"
	"CBCTF/internal/redis"
)

const (
	startVictimTaskType = "tasks:victim:start"
	stopVictimTaskType  = "tasks:victim:stop"
)

type StartVictimPayload struct {
	Victim model.Victim
}

func EnqueueStartVictimTask(victim model.Victim) (*asynq.TaskInfo, error) {
	// 靶场实例带虚拟机,创建耗时比普通靶机长,留更长的处理时限。
	timeout := 4 * time.Minute
	if victim.IsRange() {
		timeout = 15 * time.Minute
	}
	return enqueueMsgpackTask(startVictimTaskType, StartVictimPayload{victim}, asynq.MaxRetry(3), asynq.Timeout(timeout))
}

func HandleStartVictimTask(ctx context.Context, t *asynq.Task) error {
	payload, err := decodeMsgpackTask[StartVictimPayload](t)
	if err != nil {
		return err
	}
	progress := k8s.NewRunProgress(ctx, payload.Victim.RunLogTarget(), model.RunOperationStart)
	progress.Track()
	defer progress.Finish()
	return db.WithWorkloadLock(ctx, db.WorkloadLockDB, "victim", payload.Victim.ID, func() error {
		victim := payload.Victim
		log.Logger.Debugf(
			"Start victim task received: victim_id=%d user_id=%d team_id=%d challenge_id=%d pods=%d",
			victim.ID, victim.UserID.V, victim.TeamID.V, victim.ChallengeID, len(victim.Pods),
		)
		cleanupQueued := false
		claimed := false
		cleanupFailedStart := func(reason error) error {
			cleanupCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 2*time.Minute)
			defer cancel()
			// The cleanup is a run of its own, its log starts here.
			if _, err := redis.StartRunLog(cleanupCtx, victim.RunLogTarget(), model.RunOperationStop, model.RunSourceManual); err != nil {
				log.Logger.Warningf("Failed to start the victim stop log: victim_id=%d error=%v", victim.ID, err)
			}
			stopProgress := k8s.NewRunProgress(cleanupCtx, victim.RunLogTarget(), model.RunOperationStop)
			stopProgress.Track()
			defer stopProgress.Finish()
			victimRepo := db.InitVictimRepo(db.TaskDB.WithContext(cleanupCtx))
			// The stop worker shares our lock; persist partial allocation even if a
			// stop request already changed status while Kubernetes was provisioning.
			_ = victimRepo.Update(victim.ID, db.UpdateVictimOptions{
				Resources:        &victim.Resources,
				ExposedEndpoints: &victim.ExposedEndpoints,
			})
			expectedStatus := victim.Status
			victim.Status = model.TerminatingVictimStatus
			if ret := victimRepo.UpdateIfStatus(victim.ID, expectedStatus, db.UpdateVictimOptions{
				Status:           new(model.TerminatingVictimStatus),
				Resources:        &victim.Resources,
				ExposedEndpoints: &victim.ExposedEndpoints,
			}); !ret.OK {
				log.Logger.Warningf("Failed to mark victim terminating after start failure: victim_id=%d reason=%v", victim.ID, ret)
			}
			if enqueueErr := EnqueueStopVictimTask(victim); enqueueErr == nil {
				cleanupQueued = true
				return reason
			} else {
				log.Logger.Warningf("Failed to enqueue victim cleanup after start failure: victim_id=%d error=%v", victim.ID, enqueueErr)
			}

			ret := k8s.StopVictim(cleanupCtx, victim, stopProgress)
			if !ret.OK {
				prometheus.RecordK8sOperationError("stop_victim")
				return fmt.Errorf("%w; cleanup enqueue failed and synchronous cleanup failed: %v", reason, ret)
			}
			if ret = victimRepo.Delete(victim.ID); !ret.OK {
				return fmt.Errorf("%w; synchronous cleanup deleted k8s resources but failed to delete victim: %v", reason, ret)
			}
			cleanupQueued = true
			return reason
		}
		err := func() error {
			podRepo := db.InitPodRepo(db.TaskDB.WithContext(ctx))
			victimRepo := db.InitVictimRepo(db.TaskDB.WithContext(ctx))
			currentVictim, ret := victimRepo.GetByID(victim.ID, db.GetOptions{
				Preloads: map[string]db.GetOptions{"Pods": {}},
			})
			if !ret.OK {
				if ret.Msg == i18n.Model.NotFound {
					log.Logger.Debugf("Start victim skipped: victim_id=%d no longer exists", victim.ID)
					return nil
				}
				return fmt.Errorf("get victim failed: %w", ret.AsError())
			}
			if currentVictim.Status != model.WaitingVictimStatus {
				log.Logger.Infof("Start victim skipped: victim_id=%d status=%s", victim.ID, currentVictim.Status)
				return nil
			}
			victim = currentVictim
			victim.Resources.ReadyDeadline = time.Now().Add(victimReadyTimeout(victim))
			if ret = victimRepo.UpdateIfStatus(victim.ID, model.WaitingVictimStatus, db.UpdateVictimOptions{
				Status:    new(model.PendingVictimStatus),
				Resources: &victim.Resources,
			}); !ret.OK {
				if ret.Msg == i18n.Model.Victim.NotStartable {
					log.Logger.Infof("Start victim skipped: victim_id=%d status changed before provisioning", victim.ID)
					return nil
				}
				return fmt.Errorf("update victim failed: %w", ret.AsError())
			}
			claimed = true
			victim.Status = model.PendingVictimStatus
			basePodCount := len(victim.Pods)
			log.Logger.Infof(
				"Starting victim provisioning: victim_id=%d user_id=%d team_id=%d challenge_id=%d",
				victim.ID, victim.UserID.V, victim.TeamID.V, victim.ChallengeID,
			)
			victim, ret = k8s.StartVictim(ctx, victim, progress)
			if !ret.OK {
				prometheus.RecordK8sOperationError("start_victim")
				return taskResourceError("start victim failed", ret)
			}
			if len(victim.Pods) > basePodCount {
				frpcPods := victim.Pods[basePodCount:]
				frpcPodRecords := make([]model.Pod, 0, len(frpcPods))
				for _, frpcPod := range frpcPods {
					frpcPodRecords = append(frpcPodRecords, model.Pod{
						VictimID: victim.ID,
						Name:     frpcPod.Name,
					})
				}
				persistedFrpcPods, ret := podRepo.CreateBatch(frpcPodRecords)
				if !ret.OK {
					return fmt.Errorf("create frpc pod failed: %w", ret.AsError())
				}
				victim.Pods = append(append([]model.Pod(nil), victim.Pods[:basePodCount]...), persistedFrpcPods...)
			}
			victim.Resources.Submitted = true
			ret = victimRepo.UpdateIfStatus(victim.ID, model.PendingVictimStatus, db.UpdateVictimOptions{
				Spec:             &victim.Spec,
				Resources:        &victim.Resources,
				Endpoints:        &victim.Endpoints,
				ExposedEndpoints: &victim.ExposedEndpoints,
			})
			if !ret.OK {
				return fmt.Errorf("update victim after start failed: %w", ret.AsError())
			}
			log.Logger.Infof(
				"Victim resources submitted: victim_id=%d user_id=%d team_id=%d challenge_id=%d endpoints=%d exposed_endpoints=%d",
				victim.ID, victim.UserID.V, victim.TeamID.V, victim.ChallengeID, len(victim.Endpoints), len(victim.ExposedEndpoints),
			)
			return nil
		}()
		if err != nil && claimed && !cleanupQueued {
			err = cleanupFailedStart(err)
		}
		if claimed {
			prometheus.RecordVictimTransition("start", err == nil)
		}
		return err
	})
}

type StopVictimPayload struct {
	Victim model.Victim
}

// defaultVictimReadyTimeout 是没有配置就绪时限时的等待时间。
const defaultVictimReadyTimeout = 4 * time.Minute

// victimReadyTimeout 返回实例的就绪时限。
// compose 的形态只有 pod 和 vpc,靶场实例同样按 vpc 计算。
func victimReadyTimeout(victim model.Victim) time.Duration {
	seconds := config.Get().K8S.Victim.Timeout.Pod
	if victim.Mode() != model.VictimModePod {
		seconds = config.Get().K8S.Victim.Timeout.VPC
	}
	if seconds > 0 {
		return time.Duration(seconds) * time.Second
	}
	return defaultVictimReadyTimeout
}

func EnqueueStopVictimTask(victim model.Victim) error {
	// 靶场实例要销毁整套拓扑,给更长的处理时限。
	timeout := 2 * time.Minute
	if victim.IsRange() {
		timeout = 5 * time.Minute
	}
	_, err := enqueueMsgpackTask(stopVictimTaskType, StopVictimPayload{victim}, asynq.MaxRetry(3), asynq.Timeout(timeout))
	return err
}

func HandleStopVictimTask(ctx context.Context, t *asynq.Task) error {
	payload, err := decodeMsgpackTask[StopVictimPayload](t)
	if err != nil {
		return err
	}
	progress := k8s.NewRunProgress(ctx, payload.Victim.RunLogTarget(), model.RunOperationStop)
	progress.Track()
	defer progress.Finish()
	return db.WithWorkloadLock(ctx, db.WorkloadLockDB, "victim", payload.Victim.ID, func() error {
		victimRepo := db.InitVictimRepo(db.TaskDB.WithContext(ctx))
		victim, ret := victimRepo.GetByID(payload.Victim.ID, db.GetOptions{
			Preloads: map[string]db.GetOptions{"Pods": {Deleted: true}},
			Deleted:  true,
		})
		if !ret.OK {
			if ret.Msg == i18n.Model.NotFound {
				return nil
			}
			return fmt.Errorf("get victim failed: %w", ret.AsError())
		}
		if len(payload.Victim.ExposedEndpoints) > 0 && len(victim.ExposedEndpoints) == 0 {
			victim.ExposedEndpoints = payload.Victim.ExposedEndpoints
		}
		if len(victim.Pods) == 0 {
			victim.Pods = payload.Victim.Pods
		}
		log.Logger.Infof("Stopping victim: victim_id=%d user_id=%d team_id=%d challenge_id=%d", victim.ID, victim.UserID.V, victim.TeamID.V, victim.ChallengeID)
		ret = k8s.StopVictim(ctx, victim, progress)
		if !ret.OK {
			prometheus.RecordK8sOperationError("stop_victim")
			prometheus.RecordVictimTransition("stop", false)
			return fmt.Errorf("stop victim failed: %w", ret.AsError())
		}
		prometheus.RecordVictimTransition("stop", true)
		if _, err := EnqueueLoadTrafficTask(victim); err != nil {
			log.Logger.Warningf(
				"Failed to enqueue load traffic task: victim_id=%d user_id=%d team_id=%d challenge_id=%d error=%v",
				victim.ID, victim.UserID.V, victim.TeamID.V, victim.ChallengeID, err,
			)
		}
		if !victim.DeletedAt.Valid {
			ret = db.WithTransactionDB(db.TaskDB.WithContext(ctx), func(tx *db.Tx) model.RetVal {
				if ret = db.InitVictimRepo(tx).Update(victim.ID, db.UpdateVictimOptions{
					Duration: new(time.Now().Sub(victim.Start)),
				}); !ret.OK {
					return ret
				}
				if ret = db.InitVictimRepo(tx).Delete(victim.ID); !ret.OK {
					return ret
				}
				return model.SuccessRetVal()
			})
			if !ret.OK {
				return fmt.Errorf("stop victim cleanup failed: %w", ret.AsError())
			}
		}
		log.Logger.Infof("Victim stopped: victim_id=%d user_id=%d team_id=%d challenge_id=%d", victim.ID, victim.UserID.V, victim.TeamID.V, victim.ChallengeID)
		return nil
	})
}
