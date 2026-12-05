package db

import (
	"time"

	"gorm.io/gorm"

	"CBCTF/internal/model"
)

type SmtpRepo struct {
	BaseRepo[model.Smtp]
}

type UpdateSmtpOptions struct {
	Address *string
	Host    *string
	Port    *int
	Pwd     *string
	On      *bool
}

func (u UpdateSmtpOptions) Convert2Map() map[string]any {
	options := make(map[string]any)
	if u.Address != nil {
		options["address"] = *u.Address
	}
	if u.Host != nil {
		options["host"] = *u.Host
	}
	if u.Port != nil {
		options["port"] = *u.Port
	}
	if u.Pwd != nil {
		options["pwd"] = *u.Pwd
	}
	if u.On != nil {
		options["on"] = *u.On
	}
	return options
}

func InitSmtpRepo(tx *gorm.DB) *SmtpRepo {
	return &SmtpRepo{
		DB: tx,
	}
}

func (s *SmtpRepo) UpdateStatus(id uint, success bool, last time.Time) model.RetVal {
	return updateRunStatus(&s.BaseRepo, id, success, last)
}
