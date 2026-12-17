package cron

import (
	"encoding/json"
	"sync"
	"time"

	"github.com/robfig/cron/v3"

	"CBCTF/internal/db"
	"CBCTF/internal/i18n"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
	"CBCTF/internal/prometheus"
)

type taskDefinition struct {
	run  func() model.RetVal
	name string
}

var (
	c           *cron.Cron
	taskEntries sync.Map
	runningJobs sync.Map
	manualRuns  sync.WaitGroup
	taskMap     = map[string]taskDefinition{
		model.WarmChallengeImagesCronJob:  {name: model.WarmChallengeImagesCronJob, run: warmChallengeImagesTask},
		model.CloseTimeoutVictimsCronJob:  {name: model.CloseTimeoutVictimsCronJob, run: closeTimeoutVictimsTask},
		model.CloseUnCtrlVictimsCronJob:   {name: model.CloseUnCtrlVictimsCronJob, run: closeUnCtrlVictimsTask},
		model.SyncFrpsPortLocksCronJob:    {name: model.SyncFrpsPortLocksCronJob, run: syncFrpsPortLocksTask},
		model.ClearEmptyTeamCronJob:       {name: model.ClearEmptyTeamCronJob, run: clearEmptyTeamTask},
		model.UpdateFlagScoreCronJob:      {name: model.UpdateFlagScoreCronJob, run: updateFlagScoreTask},
		model.UpdateUserRankingCronJob:    {name: model.UpdateUserRankingCronJob, run: updateUserRankingTask},
		model.UpdateTeamRankingCronJob:    {name: model.UpdateTeamRankingCronJob, run: updateTeamRankingTask},
		model.StopUnCtrlGeneratorCronJob:  {name: model.StopUnCtrlGeneratorCronJob, run: stopUnCtrlGeneratorTask},
		model.ClearSubmissionMutexCronJob: {name: model.ClearSubmissionMutexCronJob, run: clearSubmissionMutexTask},
		model.CheckCheatCronJob:           {name: model.CheckCheatCronJob, run: checkCheatTask},
		model.ClearCheatMutexCronJob:      {name: model.ClearCheatMutexCronJob, run: clearCheatMutexTask},
		model.ClearJoinTeamMutexCronJob:   {name: model.ClearJoinTeamMutexCronJob, run: clearJoinTeamMutexTask},
		model.ReindexPostgresCronJob:      {name: model.ReindexPostgresCronJob, run: reindexPostgresTask},
		model.UpdateGeoCityDBCronJob:      {name: model.UpdateGeoCityDBCronJob, run: updateGeoCityDBTask},
		model.DetectImagesCronJob:         {name: model.DetectImagesCronJob, run: detectImagesTask},
	}
)

type cronLogger struct{}

func (cronLogger) Info(msg string, keysAndValues ...any) {
	log.Logger.WithField("Values", keysAndValues).Info(msg)
}

func (cronLogger) Error(err error, msg string, keysAndValues ...any) {
	log.Logger.WithField("Values", keysAndValues).Errorf("%s: %s", msg, err)
}

// cronLogAttrs keeps the attributes the RetVal rendering does not print, so a
// failed task logs the shared context once and its own attributes separately.
func cronLogAttrs(attr map[string]any) map[string]any {
	extra := make(map[string]any, len(attr))
	for key, value := range attr {
		switch key {
		case model.AttrModel, model.AttrTarget, model.AttrError:
			continue
		}
		extra[key] = value
	}
	return extra
}

// acquire marks a task as running and reports whether the caller owns the run.
func acquire(name string) bool {
	_, loaded := runningJobs.LoadOrStore(name, struct{}{})
	return !loaded
}

// IsRunning reports whether the task is executing right now.
func IsRunning(name string) bool {
	_, ok := runningJobs.Load(name)
	return ok
}

func exec(name string, task func() model.RetVal) func() {
	return func() {
		if !acquire(name) {
			log.Logger.Infof("Cron job %s is still running, skipped", name)
			return
		}
		defer runningJobs.Delete(name)
		execute(name, task)
	}
}

// execute runs a task and records its outcome.
func execute(name string, task func() model.RetVal) {
	start := time.Now()
	log.Logger.Debugf("Cron job %s is running", name)
	result := task()
	duration := time.Since(start).Seconds()
	prometheus.RecordCronJob(name, duration, result.OK)
	if result.OK && duration > time.Second.Seconds() {
		log.Logger.Debugf("%s processing time: %s", name, time.Duration(duration*float64(time.Second)))
	}
	if !result.OK {
		details, marshalErr := json.Marshal(result.Data)
		if marshalErr != nil {
			details = []byte("unavailable")
		}
		log.Logger.Warningf("%s failed: %v attributes=%v details=%s, processing time: %s", name, result, cronLogAttrs(result.Attr), details, time.Duration(duration*float64(time.Second)))
	}
	now := time.Now()
	cronjob, ret := db.InitCronJobRepo(db.CronDB).GetByUniqueField("name", name)
	if !ret.OK {
		log.Logger.Warningf("Failed to get cron job %s: %v", name, ret)
		return
	}
	if ret = db.InitCronJobRepo(db.CronDB).UpdateStatus(cronjob.ID, result.OK, now); !ret.OK {
		log.Logger.Warningf("Failed to update cron last runtime %s: %v", name, ret)
	}
}

// RunNow triggers a task immediately and returns once the task is started.
func RunNow(name string) model.RetVal {
	def, ok := taskMap[name]
	if !ok {
		return model.FailRetVal(i18n.Cron.NotRegistered, "CronJob", name, nil)
	}
	if !acquire(name) {
		return model.FailRetVal(i18n.Cron.AlreadyRunning, "CronJob", name, nil)
	}
	manualRuns.Go(func() {
		defer runningJobs.Delete(name)
		execute(name, def.run)
	})
	return model.SuccessRetVal()
}

func Init() {
	logger := cronLogger{}
	taskEntries.Clear()
	c = cron.New(cron.WithSeconds(), cron.WithChain(cron.Recover(logger), cron.SkipIfStillRunning(logger)))
}

func Start() {
	log.Logger.Info("Cron started")

	c.Schedule(cron.Every(time.Second), cron.FuncJob(collectSystemMetricsTask))
	c.Schedule(cron.Every(5*time.Second), cron.FuncJob(saveRequestLogTask))
	c.Schedule(cron.Every(5*time.Second), cron.FuncJob(saveTaskLogTask))

	if ret := reloadAll(); !ret.OK {
		log.Logger.Warningf("Failed to load cron jobs: %v", ret)
	}
	c.Start()
}

func Stop() {
	if c != nil {
		ctx := c.Stop()
		<-ctx.Done()
		c = nil
	}
	manualRuns.Wait()
}

func ReloadCronJob(name string) model.RetVal {
	def, ok := taskMap[name]
	if !ok {
		return model.FailRetVal(i18n.Cron.NotRegistered, "CronJob", name, nil)
	}
	cronJob, ret := db.InitCronJobRepo(db.CronDB).GetByUniqueField("name", name)
	if !ret.OK {
		return ret
	}
	return registerCronJob(cronJob, def, false)
}

func reloadAll() model.RetVal {
	cronJobs, _, ret := db.InitCronJobRepo(db.CronDB).List(-1, -1)
	if !ret.OK {
		return ret
	}
	for _, cronJob := range cronJobs {
		def, ok := taskMap[cronJob.Name]
		if !ok {
			log.Logger.Warningf("Skip unknown cron job: %s", cronJob.Name)
			continue
		}
		if ret = registerCronJob(cronJob, def, cronJob.RunOnStart); !ret.OK {
			return ret
		}
	}
	return model.SuccessRetVal()
}

func registerCronJob(cronJob model.CronJob, def taskDefinition, runOnStart bool) model.RetVal {
	spec := "@every " + cronJob.Schedule.String()
	schedule, err := cron.ParseStandard(spec)
	if err != nil {
		return model.FailRetVal(i18n.Cron.InvalidSchedule, "CronJob", cronJob.Name, err).WithAttrs(map[string]any{"Schedule": spec})
	}
	if runOnStart {
		schedule = &startupSchedule{Schedule: schedule, pending: true}
	}
	if value, ok := taskEntries.Load(cronJob.Name); ok {
		c.Remove(value.(cron.EntryID))
		taskEntries.Delete(cronJob.Name)
	}
	entryID := c.Schedule(schedule, cron.FuncJob(exec(def.name, def.run)))
	taskEntries.Store(cronJob.Name, entryID)
	log.Logger.Infof("Cron job loaded: %s (%s)", cronJob.Name, spec)
	return model.SuccessRetVal()
}

func FlushBufferedLogs() {
	saveRequestLogTask()
	saveTaskLogTask()
}
