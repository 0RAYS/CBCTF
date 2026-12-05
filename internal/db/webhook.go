package db

import (
	"time"

	"gorm.io/gorm"

	"CBCTF/internal/model"
)

type WebhookRepo struct {
	BaseRepo[model.Webhook]
}

type UpdateWebhookOptions struct {
	Name    *string
	URL     *string
	Method  *string
	Headers *map[string]string
	Timeout *int64
	Retry   *int
	On      *bool
	Events  *[]string
}

func (u UpdateWebhookOptions) Convert2Map() map[string]any {
	options := make(map[string]any)
	if u.Name != nil {
		options["name"] = *u.Name
	}
	if u.URL != nil {
		options["url"] = *u.URL
	}
	if u.Method != nil {
		options["method"] = *u.Method
	}
	if u.Headers != nil {
		options["headers"] = *u.Headers
	}
	if u.Timeout != nil {
		options["timeout"] = *u.Timeout
	}
	if u.Retry != nil {
		options["retry"] = *u.Retry
	}
	if u.On != nil {
		options["on"] = *u.On
	}
	if u.Events != nil {
		options["events"] = *u.Events
	}
	return options
}

func InitWebhookRepo(tx *gorm.DB) *WebhookRepo {
	return &WebhookRepo{
		DB: tx,
	}
}

func (w *WebhookRepo) UpdateStatus(id uint, success bool, last time.Time) model.RetVal {
	return updateRunStatus(&w.BaseRepo, id, success, last)
}
