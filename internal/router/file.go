package router

import (
	"context"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"

	"CBCTF/internal/config"
	"CBCTF/internal/db"
	"CBCTF/internal/dto"
	"CBCTF/internal/i18n"
	"CBCTF/internal/log"
	"CBCTF/internal/middleware"
	"CBCTF/internal/model"
	"CBCTF/internal/oa"
	"CBCTF/internal/resp"
	"CBCTF/internal/service"
	"CBCTF/internal/task"
	"CBCTF/internal/utils"
)

var DefaultPicture = map[string][]byte{
	"github":  oa.GithubLogo,
	"hduhelp": oa.HDUHelpLogo,
	"hdu":     oa.HDULogo,
}

func DefaultAssets(ctx *gin.Context) {
	var form dto.GetAssetForm
	if !bindForm(ctx, &form) {
		return
	}
	file, ok := DefaultPicture[form.Filename]
	if !ok {
		resp.JSON(ctx, model.FailRetVal(i18n.Model.File.NotFound, "File", form.Filename, nil))
		return
	}
	ctx.Writer.Header().Set("File", "true")
	ctx.Data(http.StatusOK, "application/octet-stream", file)
}

func DownloadFile(eventType string) gin.HandlerFunc {
	return func(ctx *gin.Context) {
		ctx.Set(middleware.CTXEventTypeKey, eventType)
		file := middleware.GetFile(ctx)
		if _, err := os.Stat(string(file.Path)); err != nil {
			if os.IsNotExist(err) {
				// 文件不存在时保留数据库记录
				resp.JSON(ctx, model.FailRetVal(i18n.Model.File.NotFound, "File", string(file.Path), nil))
				return
			}
			log.Logger.Warningf("Failed to get file: %s", err)
			resp.JSON(ctx, model.FailRetVal(i18n.Common.UnknownError, "File", string(file.Path), err))
			return
		}
		ctx.Writer.Header().Set("File", "true")
		ctx.Set(middleware.CTXEventSuccessKey, true)
		ctx.FileAttachment(string(file.Path), file.Filename)
	}
}

// saveUploadedTemp stores an upload next to its target so validation and record
// replacement can finish before the live file is replaced atomically.
func saveUploadedTemp(file *multipart.FileHeader, target string) (string, error) {
	dir := filepath.Dir(target)
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return "", err
	}
	source, err := file.Open()
	if err != nil {
		return "", err
	}
	defer func() { _ = source.Close() }()
	temp, err := os.CreateTemp(dir, "."+filepath.Base(target)+".upload-*")
	if err != nil {
		return "", err
	}
	_, copyErr := io.Copy(temp, source)
	closeErr := temp.Close()
	if copyErr != nil {
		_ = os.Remove(temp.Name())
		return "", copyErr
	}
	if closeErr != nil {
		_ = os.Remove(temp.Name())
		return "", closeErr
	}
	return temp.Name(), nil
}

// saveUploadedFile 写入上传内容，写入失败时删除刚登记的文件记录。
func saveUploadedFile(ctx *gin.Context, file *multipart.FileHeader, record model.File) error {
	err := os.MkdirAll(filepath.Dir(string(record.Path)), 0o755)
	if err == nil {
		err = ctx.SaveUploadedFile(file, string(record.Path))
	}
	if err == nil {
		return nil
	}
	log.Logger.Warningf("Failed to save file: %s", err)
	if ret := db.InitFileRepo(db.DB.WithContext(ctx.Request.Context())).DeleteByRandID(record.RandID); !ret.OK {
		log.Logger.Warningf("Failed to drop the file record of a failed upload: %s", ret)
	}
	return err
}

func UploadPicture(v string) gin.HandlerFunc {
	return func(ctx *gin.Context) {
		file, err := ctx.FormFile(string(model.PictureFileType))
		if err != nil {
			resp.JSON(ctx, model.FailRetVal(i18n.Response.BadRequest, "Upload", string(model.PictureFileType), err))
			return
		}
		ctx.Set(middleware.CTXEventTypeKey, model.UploadPictureEventType)
		var modelName string
		var id uint
		switch v {
		case "self":
			id = middleware.GetSelf(ctx).ID
			modelName = model.Name(model.User{})
		case "user":
			id = middleware.GetUser(ctx).ID
			modelName = model.Name(model.User{})
		case "contest":
			id = middleware.GetContest(ctx).ID
			modelName = model.Name(model.Contest{})
		case "team":
			id = middleware.GetTeam(ctx).ID
			modelName = model.Name(model.Team{})
		case "oauth":
			id = middleware.GetOauth(ctx).ID
			modelName = model.Name(model.Oauth{})
		case "branding":
			var ret model.RetVal
			id, ret = service.GetDefaultBrandingID(db.DB.WithContext(ctx.Request.Context()))
			if !ret.OK {
				resp.JSON(ctx, ret)
				return
			}
			modelName = model.Name(model.Branding{})
		}
		record, ret := service.SavePicture(db.DB.WithContext(ctx.Request.Context()), modelName, id, file)
		if !ret.OK {
			resp.JSON(ctx, ret)
			return
		}
		if err = saveUploadedFile(ctx, file, record); err != nil {
			resp.JSON(ctx, model.FailRetVal(i18n.Common.UnknownError, "File", string(record.Path), err))
			return
		}
		path, ret := service.UpdatePicture(db.DB.WithContext(ctx.Request.Context()), v, id, record)
		if !ret.OK {
			resp.JSON(ctx, ret)
			return
		}
		if v != "contest" {
			_, _ = task.EnqueueResizeImageTask(string(record.Path), 100, 100)
		}
		path = fmt.Sprintf("%s/%s", config.Get().PublicURL, strings.TrimPrefix(path, "/"))
		ctx.Set(middleware.CTXEventSuccessKey, true)
		resp.JSON(ctx, model.SuccessRetVal(path))
	}
}

func UploadChallenge(ctx *gin.Context) {
	file, err := ctx.FormFile(string(model.ChallengeFileType))
	if err != nil {
		resp.JSON(ctx, model.FailRetVal(i18n.Response.BadRequest, "Upload", string(model.ChallengeFileType), err))
		return
	}
	ctx.Set(middleware.CTXEventTypeKey, model.UploadChallengeFileEventType)
	var path string
	challenge := middleware.GetChallenge(ctx)
	switch challenge.Type {
	case model.StaticChallengeType, model.PodsChallengeType:
		path = challenge.StaticPath()
	case model.DynamicChallengeType:
		path = challenge.GeneratorPath()
	default:
		resp.JSON(ctx, model.FailRetVal(i18n.Model.Challenge.InvalidType, "Challenge", fmt.Sprintf("challenge_id=%d,type=%s", challenge.ID, challenge.Type), nil))
		return
	}
	tempPath, err := saveUploadedTemp(file, path)
	if err != nil {
		log.Logger.Warningf("Failed to save file: %s", err)
		resp.JSON(ctx, model.FailRetVal(i18n.Common.UnknownError, "File", path, err))
		return
	}
	defer func() { _ = os.Remove(tempPath) }()
	if _, ret := service.SaveChallenge(db.DB.WithContext(ctx.Request.Context()), challenge, file, path); !ret.OK {
		resp.JSON(ctx, ret)
		return
	}
	if err = os.Rename(tempPath, path); err != nil {
		log.Logger.Warningf("Failed to replace challenge file: %s", err)
		resp.JSON(ctx, model.FailRetVal(i18n.Common.UnknownError, "File", path, err))
		return
	}
	ctx.Set(middleware.CTXEventSuccessKey, true)
	resp.JSON(ctx, model.SuccessRetVal())
}

func UploadWriteup(ctx *gin.Context) {
	file, err := ctx.FormFile(string(model.WriteupFileType))
	if err != nil {
		resp.JSON(ctx, model.FailRetVal(i18n.Response.BadRequest, "Upload", string(model.WriteupFileType), err))
		return
	}
	ctx.Set(middleware.CTXEventTypeKey, model.UploadWriteupEventType)
	contest := middleware.GetContest(ctx)
	team := middleware.GetTeam(ctx)
	record, ret := service.SaveWriteup(db.DB.WithContext(ctx.Request.Context()), contest, team, file)
	if !ret.OK {
		resp.JSON(ctx, ret)
		return
	}
	if err = saveUploadedFile(ctx, file, record); err != nil {
		resp.JSON(ctx, model.FailRetVal(i18n.Common.UnknownError, "File", string(record.Path), err))
		return
	}
	ctx.Set(middleware.CTXEventSuccessKey, true)
	resp.JSON(ctx, ret)
}

func GetFiles(ctx *gin.Context) {
	var form dto.GetFilesForm
	if !bindForm(ctx, &form) {
		return
	}
	files, count, ret := service.ListFiles(db.DB.WithContext(ctx.Request.Context()), form)
	if !ret.OK {
		resp.JSON(ctx, ret)
		return
	}
	data := make([]gin.H, 0)
	for _, file := range files {
		data = append(data, resp.GetFileResp(file))
	}
	resp.JSON(ctx, model.SuccessRetVal(gin.H{"count": count, "files": data}))
}

func GetWriteUPs(ctx *gin.Context) {
	var form dto.ListModelsForm
	if !bindForm(ctx, &form) {
		return
	}
	writeups, count, ret := service.ListWriteups(db.DB.WithContext(ctx.Request.Context()), middleware.GetTeam(ctx), form)
	if !ret.OK {
		resp.JSON(ctx, ret)
		return
	}
	data := make([]gin.H, 0)
	for _, writeup := range writeups {
		data = append(data, resp.GetFileResp(writeup))
	}
	resp.JSON(ctx, model.SuccessRetVal(gin.H{"count": count, "writeups": data}))
}

func ExportContestWriteups(ctx *gin.Context) {
	contest := middleware.GetContest(ctx)
	src := filepath.Join(config.DataDir, "writeups", "contest-"+strconv.FormatUint(uint64(contest.ID), 10))
	if stat, err := os.Stat(src); err != nil || !stat.IsDir() {
		if err != nil && !os.IsNotExist(err) {
			log.Logger.Warningf("Failed to stat writeup directory: %s", err)
		}
		resp.JSON(ctx, model.FailRetVal(i18n.Model.File.NotFound, "File", src, nil))
		return
	}
	filename := "contest-" + strconv.FormatUint(uint64(contest.ID), 10) + ".zip"
	dest := filepath.Join(src, "writeups.zip")
	if err := utils.ZipWithContext(context.Background(), src, dest, nil); err != nil {
		log.Logger.Warningf("Failed to archive contest writeups: %s", err)
		resp.JSON(ctx, model.FailRetVal(i18n.Common.UnknownError, "ContestWriteup", dest, err))
		return
	}
	ctx.Writer.Header().Set("File", "true")
	ctx.FileAttachment(dest, filename)
}

func DeleteFiles(ctx *gin.Context) {
	var form dto.DeleteFileForm
	if !bindForm(ctx, &form) {
		return
	}
	ctx.Set(middleware.CTXEventTypeKey, model.DeleteFileEventType)
	ret := service.DeleteFiles(db.DB.WithContext(ctx.Request.Context()), form)
	if !ret.OK {
		resp.JSON(ctx, ret)
		return
	}
	ctx.Set(middleware.CTXEventSuccessKey, true)
	resp.JSON(ctx, model.SuccessRetVal())
}
