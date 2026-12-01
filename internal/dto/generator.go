package dto

import (
	"github.com/gin-gonic/gin"

	"CBCTF/internal/model"
)

type ListGeneratorsForm struct {
	ListModelsForm
	ChallengeID uint `form:"challenge_id" json:"challenge_id"`
	Deleted     bool `form:"deleted" json:"deleted"`
}

func (f *ListGeneratorsForm) Validate(ctx *gin.Context) model.RetVal {
	if ret := f.ListModelsForm.Validate(ctx); !ret.OK {
		return ret
	}
	return model.SuccessRetVal()
}

type StartGeneratorsForm struct {
	Challenges []string `form:"challenges" json:"challenges" binding:"required,dive,uuid"`
}

type StopGeneratorsForm struct {
	Generators []uint `form:"generators" json:"generators" binding:"required,dive,gt=0"`
}

type GetGeneratorLogsForm struct {
	Lines int64 `form:"lines" json:"lines" binding:"omitempty,gt=0"`
}

func (f *GetGeneratorLogsForm) Validate(_ *gin.Context) model.RetVal {
	if f.Lines <= 0 {
		f.Lines = 1000
	}
	return model.SuccessRetVal()
}
