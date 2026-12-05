package cron

import (
	"context"
	"time"

	"CBCTF/internal/db"
	"CBCTF/internal/model"
	"CBCTF/internal/service"
)

// detectImagesTask detects the images of the whole challenge library and of the
// unfinished contests. The run merges into the common detection cache, so the
// system-wide view and the contest views share the results.
func detectImagesTask() model.RetVal {
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Minute)
	defer cancel()
	root := db.CronDB.WithContext(ctx)
	images, ret := service.DetectionImages(root, time.Now())
	if !ret.OK {
		return ret
	}
	return service.DetectImages(ctx, images, model.ImageScopeGlobal, model.RunSourceScheduled)
}
