package service

import (
	"fmt"
	"mime/multipart"
	"path/filepath"
	"strconv"
	"strings"

	"gorm.io/gorm"

	"CBCTF/internal/config"
	"CBCTF/internal/db"
	"CBCTF/internal/dto"
	"CBCTF/internal/i18n"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
	"CBCTF/internal/prometheus"
	"CBCTF/internal/utils"
)

// fileInfo 读取上传文件的大小与内容哈希。
func fileInfo(file *multipart.FileHeader) (int64, string, model.RetVal) {
	size, hash, err := utils.GetFileInfoByHeader(file)
	if err != nil {
		log.Logger.Warningf("Failed to get file info: %s", err)
		return 0, "", model.FailRetVal(i18n.Common.UnknownError, "File", file.Filename, err)
	}
	return size, hash, model.SuccessRetVal()
}

func SavePicture(tx *gorm.DB, modelName string, modelID uint, file *multipart.FileHeader) (model.File, model.RetVal) {
	suffix := strings.ToLower(filepath.Ext(file.Filename))
	switch suffix {
	case ".png", ".jpg", ".jpeg", ".gif":
	default:
		return model.File{}, model.FailRetVal(i18n.Model.File.NotAllowed, "File", "suffix="+suffix, nil)
	}
	size, hash, ret := fileInfo(file)
	if !ret.OK {
		return model.File{}, ret
	}
	record, ret := db.InitFileRepo(tx).Create(model.File{
		RandID:   utils.UUID(),
		Filename: file.Filename,
		Size:     size,
		Path:     model.FilePath(filepath.Join(config.DataDir, "pictures", utils.UUID()+suffix)),
		Model:    modelName,
		ModelID:  modelID,
		Suffix:   suffix,
		Hash:     hash,
		Type:     model.PictureFileType,
	})
	if ret.OK {
		prometheus.RecordFileUpload(string(model.PictureFileType), record.Size)
	}
	return record, ret
}

func UpdatePicture(tx *gorm.DB, modelName string, id uint, record model.File) (string, model.RetVal) {
	var ret model.RetVal
	path := model.FileURL(fmt.Sprintf("/pictures/%s", record.RandID))
	switch modelName {
	case "self", "user":
		ret = db.InitUserRepo(tx).Update(id, db.UpdateUserOptions{Picture: &path})
	case "contest":
		ret = db.InitContestRepo(tx).Update(id, db.UpdateContestOptions{Picture: &path})
	case "team":
		ret = db.InitTeamRepo(tx).Update(id, db.UpdateTeamOptions{Picture: &path})
	case "oauth":
		ret = db.InitOauthRepo(tx).Update(id, db.UpdateOauthOptions{Picture: &path})
	case "branding":
		ret = db.InitBrandingRepo(tx).Update(id, db.UpdateBrandingOptions{HomeLogo: &path})
	default:
		ret = model.FailRetVal(i18n.Model.File.InvalidPicture, "File", fmt.Sprintf("model=%s", modelName), nil)
	}
	return string(path), ret
}

func SaveChallenge(tx *gorm.DB, challenge model.Challenge, file *multipart.FileHeader, path string) (model.File, model.RetVal) {
	var result model.File
	ret := db.WithTransactionDB(tx, func(tx *gorm.DB) model.RetVal {
		fileRepo := db.InitFileRepo(tx)
		suffix := strings.ToLower(filepath.Ext(file.Filename))
		size, hash, ret := fileInfo(file)
		if !ret.OK {
			return ret
		}
		existing, ret := fileRepo.Get(db.GetOptions{
			Conditions: map[string]any{"model": model.Name(challenge), "model_id": challenge.ID, "type": model.ChallengeFileType},
		})
		if !ret.OK && ret.Msg != i18n.Model.NotFound {
			return ret
		}
		hasExisting := ret.OK
		if hasExisting && hash == existing.Hash {
			result = existing
			return model.SuccessRetVal()
		}
		record, ret := fileRepo.Create(model.File{
			RandID:   utils.UUID(),
			Filename: file.Filename,
			Size:     size,
			Path:     model.FilePath(path),
			Model:    model.Name(challenge),
			ModelID:  challenge.ID,
			Suffix:   suffix,
			Hash:     hash,
			Type:     model.ChallengeFileType,
		})
		if !ret.OK {
			return ret
		}
		if hasExisting {
			if ret = fileRepo.Delete(existing.ID); !ret.OK {
				return ret
			}
		}
		result = record
		return model.SuccessRetVal()
	})
	if ret.OK {
		prometheus.RecordFileUpload(string(model.ChallengeFileType), result.Size)
	}
	return result, ret
}

func SaveWriteup(tx *gorm.DB, contest model.Contest, team model.Team, file *multipart.FileHeader) (model.File, model.RetVal) {
	suffix := strings.ToLower(filepath.Ext(file.Filename))
	switch suffix {
	case ".pdf", ".docx", ".doc":
	default:
		return model.File{}, model.FailRetVal(i18n.Model.File.NotAllowed, "File", "suffix="+suffix, nil)
	}
	size, hash, ret := fileInfo(file)
	if !ret.OK {
		return model.File{}, ret
	}
	record, ret := db.InitFileRepo(tx).Create(model.File{
		RandID:   utils.UUID(),
		Filename: file.Filename,
		Size:     size,
		Path: model.FilePath(filepath.Join(
			config.DataDir,
			"writeups",
			"contest-"+strconv.FormatUint(uint64(contest.ID), 10),
			"team-"+strconv.FormatUint(uint64(team.ID), 10),
			utils.UUID()+suffix,
		)),
		Model:   model.Name(team),
		ModelID: team.ID,
		Suffix:  suffix,
		Hash:    hash,
		Type:    model.WriteupFileType,
	})
	if ret.OK {
		prometheus.RecordFileUpload(string(model.WriteupFileType), record.Size)
	}
	return record, ret
}

func ListFiles(tx *gorm.DB, form dto.GetFilesForm) ([]model.File, int64, model.RetVal) {
	options := db.GetOptions{Sort: []string{"id DESC"}}
	if form.Type != "" {
		options.Conditions = map[string]any{"type": form.Type}
	}
	return db.InitFileRepo(tx).List(form.Limit, form.Offset, options)
}

func ListWriteups(tx *gorm.DB, team model.Team, form dto.ListModelsForm) ([]model.File, int64, model.RetVal) {
	return db.InitFileRepo(tx).List(form.Limit, form.Offset, db.GetOptions{
		Conditions: map[string]any{"model": model.Name(team), "model_id": team.ID, "type": model.WriteupFileType},
		Sort:       []string{"id DESC"},
	})
}

func DeleteFiles(tx *gorm.DB, form dto.DeleteFileForm) model.RetVal {
	return db.InitFileRepo(tx).DeleteByRandID(form.FileIDs...)
}
