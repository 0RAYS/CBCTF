package service

import (
	"fmt"

	"gorm.io/gorm"

	"CBCTF/internal/db"
	"CBCTF/internal/dto"
	"CBCTF/internal/i18n"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
	"CBCTF/internal/redis"
	"CBCTF/internal/task"
	"CBCTF/internal/utils"
)

func SendEmail(user model.User) model.RetVal {
	token := utils.UUID()
	if ret := redis.SetEmailVerifyToken(user.ID, token); !ret.OK {
		return ret
	}
	if _, err := task.EnqueueSendEmailTask(user.Email, token); err != nil {
		log.Logger.Warningf("Failed to enqueue send email task: %s", err)
		return model.FailRetVal(i18n.Task.EnqueueError, "Email", fmt.Sprintf("user_id=%d", user.ID), err)
	}
	return model.SuccessRetVal()
}

func VerifyEmail(tx *gorm.DB, form dto.VerifyEmail) model.RetVal {
	userID, ret := redis.GetEmailVerifyUserID(form.Token)
	if !ret.OK {
		return model.FailRetVal(i18n.Model.Email.InvalidVerifyToken, "EmailVerifyToken", "", nil)
	}
	if ret = redis.DelEmailVerifyToken(form.Token, userID); !ret.OK {
		return ret
	}
	return db.InitUserRepo(tx).Update(userID, db.UpdateUserOptions{Verified: new(true)})
}

// SendPasswordResetEmail 向用户邮箱发送密码重置链接
func SendPasswordResetEmail(tx *gorm.DB, form dto.ForgotPasswordForm) model.RetVal {
	user, ret := db.InitUserRepo(tx).GetByUniqueField("email", form.Email)
	if !ret.OK {
		return ret
	}
	token := utils.UUID()
	if ret = redis.SetPasswordResetToken(user.ID, token); !ret.OK {
		return ret
	}
	if _, err := task.EnqueueSendResetPasswordEmailTask(user.Email, token); err != nil {
		log.Logger.Warningf("Failed to enqueue send reset password email task: %s", err)
		return model.FailRetVal(i18n.Task.EnqueueError, "Email", fmt.Sprintf("user_id=%d", user.ID), err)
	}
	return model.SuccessRetVal()
}

// ResetUserPassword 验证重置 token 并更新密码，同时将邮箱设为已验证
func ResetUserPassword(tx *gorm.DB, form dto.ResetPasswordForm) model.RetVal {
	userID, ret := redis.GetPasswordResetUserID(form.Token)
	if !ret.OK {
		return model.FailRetVal(i18n.Model.User.InvalidResetToken, "PasswordResetToken", "", nil)
	}
	if ret = redis.DelPasswordResetToken(form.Token, userID); !ret.OK {
		return ret
	}
	hashed, ret := hashPassword(form.Password)
	if !ret.OK {
		return ret
	}
	return db.InitUserRepo(tx).Update(userID, db.UpdateUserOptions{
		Password: &hashed,
		Verified: new(true),
	})
}

func ListEmails(tx *gorm.DB, smtp model.Smtp, form dto.ListModelsForm) ([]model.Email, int64, model.RetVal) {
	options := db.GetOptions{Sort: []string{"created_at DESC"}}
	if smtp.ID > 0 {
		options.Conditions = map[string]any{"smtp_id": smtp.ID}
	}
	return db.InitEmailRepo(tx).List(form.Limit, form.Offset, options)
}
