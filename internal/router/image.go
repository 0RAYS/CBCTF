package router

import (
	"slices"
	"strings"
	"time"

	"github.com/gin-gonic/gin"

	"CBCTF/internal/db"
	"CBCTF/internal/dto"
	"CBCTF/internal/middleware"
	"CBCTF/internal/model"
	"CBCTF/internal/resp"
	"CBCTF/internal/service"
)

// formatNodeImages reports the cached detection result per node, limited to
// the target images. The node list stays live, so a node that joined after
// the detection is still selectable.
func formatNodeImages(nodes []string, detection *model.ImageDetection, targetImages []string) []gin.H {
	targetSet := make(map[string]struct{}, len(targetImages))
	for _, image := range targetImages {
		targetSet[image] = struct{}{}
	}
	results := make(map[string]model.NodeImageDetection)
	if detection != nil {
		for _, node := range detection.Nodes {
			results[node.Node] = node
		}
	}
	data := make([]gin.H, 0, len(nodes))
	for _, node := range nodes {
		states := make(map[string]string)
		if result, ok := results[node]; ok {
			for image, state := range result.States {
				if _, ok := targetSet[image]; ok {
					states[image] = state
				}
			}
		}
		data = append(data, gin.H{
			"node": node,
			// states holds the state of every target image on the node.
			"states": states,
		})
	}
	slices.SortFunc(data, func(a, b gin.H) int { return strings.Compare(a["node"].(string), b["node"].(string)) })
	return data
}

func detectedAt(detection *model.ImageDetection) string {
	if detection == nil || detection.DetectedAt.IsZero() {
		return ""
	}
	// The nanosecond part keeps two consecutive detections apart.
	return detection.DetectedAt.Format(time.RFC3339Nano)
}

func GetImages(ctx *gin.Context) {
	targetImages, ret := service.ListChallengeImages(db.DB.WithContext(ctx.Request.Context()))
	if !ret.OK {
		resp.JSON(ctx, ret)
		return
	}
	nodes, ret := service.ListNodeNames(ctx.Request.Context())
	if !ret.OK {
		resp.JSON(ctx, ret)
		return
	}
	detection := service.LoadImageDetection(ctx.Request.Context())
	resp.JSON(ctx, model.SuccessRetVal(gin.H{
		"nodes":         formatNodeImages(nodes, detection, targetImages),
		"target_images": targetImages,
		"detected_at":   detectedAt(detection),
	}))
}

func GetContestImage(ctx *gin.Context) {
	contest := middleware.GetContest(ctx)
	targetImages, ret := service.ListContestImages(db.DB.WithContext(ctx.Request.Context()), contest)
	if !ret.OK {
		resp.JSON(ctx, ret)
		return
	}
	nodes, ret := service.ListNodeNames(ctx.Request.Context())
	if !ret.OK {
		resp.JSON(ctx, ret)
		return
	}
	detection := service.LoadImageDetection(ctx.Request.Context())
	resp.JSON(ctx, model.SuccessRetVal(gin.H{
		"nodes":         formatNodeImages(nodes, detection, targetImages),
		"target_images": targetImages,
		"detected_at":   detectedAt(detection),
	}))
}

// DetectImages starts a detection run for the whole challenge library.
func DetectImages(ctx *gin.Context) {
	targetImages, ret := service.ListChallengeImages(db.DB.WithContext(ctx.Request.Context()))
	if !ret.OK {
		resp.JSON(ctx, ret)
		return
	}
	ret = service.DetectImages(ctx.Request.Context(), targetImages, model.ImageScopeGlobal, model.RunSourceManual)
	ctx.Set(middleware.CTXEventTypeKey, model.DetectImageEventType)
	ctx.Set(middleware.CTXEventSuccessKey, ret.OK)
	resp.JSON(ctx, ret)
}

// DetectContestImages starts a detection run for one contest.
func DetectContestImages(ctx *gin.Context) {
	contest := middleware.GetContest(ctx)
	targetImages, ret := service.ListContestImages(db.DB.WithContext(ctx.Request.Context()), contest)
	if !ret.OK {
		resp.JSON(ctx, ret)
		return
	}
	ret = service.DetectImages(ctx.Request.Context(), targetImages, model.ImageContestScope(contest.ID), model.RunSourceManual)
	ctx.Set(middleware.CTXEventTypeKey, model.DetectImageEventType)
	ctx.Set(middleware.CTXEventSuccessKey, ret.OK)
	resp.JSON(ctx, ret)
}

// GetImageLogs returns the latest detection and warmup logs of the system-wide
// image management.
func GetImageLogs(ctx *gin.Context) {
	resp.JSON(ctx, model.SuccessRetVal(service.LoadImageLogs(ctx.Request.Context(), model.ImageScopeGlobal)))
}

// GetContestImageLogs returns the latest detection and warmup logs of one
// contest.
func GetContestImageLogs(ctx *gin.Context) {
	contest := middleware.GetContest(ctx)
	resp.JSON(ctx, model.SuccessRetVal(service.LoadImageLogs(ctx.Request.Context(), model.ImageContestScope(contest.ID))))
}

func PullImages(ctx *gin.Context) {
	var form dto.PullImageForm
	if !bindForm(ctx, &form) {
		return
	}
	ctx.Set(middleware.CTXEventTypeKey, model.PullImageEventType)
	ret := service.PullContestImage(ctx.Request.Context(), form, imageScope(ctx))
	ctx.Set(middleware.CTXEventSuccessKey, ret.OK)
	resp.JSON(ctx, ret)
}

// imageScope returns the scope of the image page the request comes from. The
// system-wide page and the contest pages keep their own logs.
func imageScope(ctx *gin.Context) string {
	if contest := middleware.GetContest(ctx); contest.ID != 0 {
		return model.ImageContestScope(contest.ID)
	}
	return model.ImageScopeGlobal
}
