package cron

import (
	"context"
	"strings"
	"time"

	"CBCTF/internal/config"
	"CBCTF/internal/i18n"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
	"CBCTF/internal/service"
)

func updateGeoCityDBTask() model.RetVal {
	source := strings.TrimSpace(config.Get().GeoCityDB.URL)
	if source == "" {
		log.Logger.Debugf("GeoCityDB update skipped: download URL is empty")
		return model.SuccessRetVal()
	}
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Minute)
	defer cancel()
	if err := service.DownloadGeoCityDB(ctx, source); err != nil {
		return model.FailRetVal(i18n.Common.UnknownError, "GeoCityDB", service.GeoCityDBPath(), err)
	}
	log.Logger.Infof("GeoCityDB updated")
	return model.SuccessRetVal()
}
