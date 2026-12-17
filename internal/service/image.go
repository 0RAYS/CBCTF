package service

import (
	"context"
	"fmt"
	"slices"
	"strings"
	"time"

	"gorm.io/gorm"
	corev1 "k8s.io/api/core/v1"

	"CBCTF/internal/config"
	"CBCTF/internal/db"
	"CBCTF/internal/dto"
	"CBCTF/internal/i18n"
	"CBCTF/internal/k8s"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
	"CBCTF/internal/redis"
	"CBCTF/internal/task"
)

func challengeSidecarImages(challenge model.Challenge) []string {
	var sidecars []string
	if challenge.Type == model.DynamicChallengeType {
		sidecars = append(sidecars, config.Get().K8S.Generator.Image)
	}
	if challenge.Type == model.PodsChallengeType {
		if config.Get().K8S.Capture.Enabled {
			sidecars = append(sidecars, config.Get().K8S.Capture.Image)
		}
		if config.Get().K8S.Frp.Enabled {
			sidecars = append(sidecars, config.Get().K8S.Frp.FrpcImage, config.Get().K8S.Frp.NginxImage)
		}
	}
	return sidecars
}

func ChallengeImages(challenge model.Challenge) []string {
	return k8s.ChallengeImages(challenge, challengeSidecarImages(challenge)...)
}

// ListContestImages 返回某场比赛题目用到的镜像。
func ListContestImages(tx *gorm.DB, contest model.Contest) ([]string, model.RetVal) {
	challenges, _, ret := db.InitChallengeRepo(tx).List(-1, -1, db.GetOptions{
		Conditions: map[string]any{"contest_id": contest.ID},
	})
	if !ret.OK {
		return nil, ret
	}
	images := make([]string, 0)
	for _, challenge := range challenges {
		images = append(images, ChallengeImages(challenge)...)
	}
	slices.Sort(images)
	return slices.Compact(images), model.SuccessRetVal()
}

// ListChallengeImages covers the whole library, including challenges not yet
// referenced by a contest, plus the platform's enabled runtime dependencies.
func ListChallengeImages(tx *gorm.DB) ([]string, model.RetVal) {
	challenges, ret := db.InitChallengeRepo(tx.Select("type", "generator_image", "template")).FindAll()
	if !ret.OK {
		return nil, ret
	}
	sidecars := append(challengeSidecarImages(model.Challenge{Type: model.DynamicChallengeType}), challengeSidecarImages(model.Challenge{Type: model.PodsChallengeType})...)
	images := k8s.ChallengeImages(model.Challenge{}, sidecars...)
	for _, challenge := range challenges {
		images = append(images, ChallengeImages(challenge)...)
	}
	slices.Sort(images)
	return slices.Compact(images), model.SuccessRetVal()
}

func warmChallengeImages(challenge model.Challenge) {
	if err := task.EnqueuePrepullTask(ChallengeImages(challenge)); err != nil {
		log.Logger.Warningf("Failed to enqueue image warmup: challenge_id=%d error=%v", challenge.ID, err)
	}
}

// ListNodeNames returns the schedulable nodes the detection and the warmup target.
func ListNodeNames(ctx context.Context) ([]string, model.RetVal) {
	ctx, cancel := context.WithTimeout(ctx, time.Minute)
	defer cancel()
	nodes, ret := k8s.ListSchedulableNodes(ctx)
	if !ret.OK {
		return nil, ret
	}
	names := make([]string, 0, len(nodes))
	for _, node := range nodes {
		names = append(names, node.Name)
	}
	return names, model.SuccessRetVal()
}

// DetectionImages returns the images a detection run has to cover: the whole
// challenge library and the images of the unfinished contests. A contest
// challenge is a copy of a library challenge, so it can name images the
// library entry does not.
func DetectionImages(tx *gorm.DB, now time.Time) ([]string, model.RetVal) {
	images, ret := ListChallengeImages(tx)
	if !ret.OK {
		return nil, ret
	}
	contests, ret := db.InitContestRepo(tx).ListUnfinished(now)
	if !ret.OK {
		return nil, ret
	}
	for _, contest := range contests {
		contestImages, ret := ListContestImages(tx, contest)
		if !ret.OK {
			return nil, ret
		}
		images = append(images, contestImages...)
	}
	slices.Sort(images)
	return slices.Compact(images), model.SuccessRetVal()
}

// DetectImages starts a detection run for the given images. The run probes the
// nodes with imagePullPolicy: Never and merges its result into the common
// detection cache. The scope tells the run which log reports its progress.
func DetectImages(ctx context.Context, images []string, scope, source string) model.RetVal {
	batch := model.NewBatch(1)
	if len(images) == 0 {
		batch.Skip("images", "no images")
		return batch.Result(ctx)
	}
	if _, err := redis.StartRunLog(ctx, scope, model.ImageOperationDetect, source); err != nil {
		log.Logger.Warningf("Failed to start the image detection log: error=%v", err)
	}
	if err := task.EnqueueImageDetect(images, scope); err != nil {
		log.Logger.Warningf("Failed to enqueue image detection: error=%v", err)
		batch.Fail("images", "enqueue", model.FailRetVal(i18n.Task.EnqueueError, "ImageDetect", "", err))
		return batch.Result(ctx)
	}
	batch.Success("images", "queued")
	return batch.Result(ctx)
}

// LoadImageLogs returns the latest detection and warmup logs of one scope.
func LoadImageLogs(ctx context.Context, scope string) *model.ImageLogs {
	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	logs := &model.ImageLogs{}
	detect, err := redis.LoadRunLog(ctx, scope, model.ImageOperationDetect)
	if err != nil {
		log.Logger.Warningf("Failed to load the image detection log: error=%v", err)
	}
	logs.Detect = detect
	warmup, err := redis.LoadRunLog(ctx, scope, model.ImageOperationWarmup)
	if err != nil {
		log.Logger.Warningf("Failed to load the image warmup log: error=%v", err)
	}
	logs.Warmup = warmup
	return logs
}

// LoadImageDetection returns the common detection result, if any.
func LoadImageDetection(ctx context.Context) *model.ImageDetection {
	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	detection, err := redis.LoadImageDetection(ctx)
	if err != nil {
		log.Logger.Warningf("Failed to load the image detection result: error=%v", err)
		return nil
	}
	return detection
}

func PullContestImage(ctx context.Context, form dto.PullImageForm, scope string) model.RetVal {
	ctx, cancel := context.WithTimeout(ctx, time.Minute)
	defer cancel()
	nodes, ret := k8s.ListSchedulableNodes(ctx)
	if !ret.OK {
		return ret
	}

	nodeMap := make(map[string]*corev1.Node, len(nodes))
	for _, node := range nodes {
		nodeMap[node.Name] = node
	}

	targetImages := make(map[string][]string)
	seen := make(map[string]map[string]struct{})
	for _, target := range form.Targets {
		nodeName := strings.TrimSpace(target.Node)
		imageName := strings.TrimSpace(target.Image)
		if nodeName == "" || imageName == "" {
			continue
		}
		imageName = k8s.NormalizeImage(imageName)
		node, ok := nodeMap[nodeName]
		if !ok || node == nil {
			return model.FailRetVal(i18n.Response.BadRequest, "Node", nodeName, fmt.Errorf("unknown node: %s", nodeName))
		}

		if _, ok = seen[nodeName]; !ok {
			seen[nodeName] = make(map[string]struct{})
		}
		if _, ok = seen[nodeName][imageName]; ok {
			continue
		}
		seen[nodeName][imageName] = struct{}{}
		targetImages[nodeName] = append(targetImages[nodeName], imageName)
	}

	names := make([]string, 0, len(targetImages))
	for name := range targetImages {
		names = append(names, name)
	}
	slices.Sort(names)
	batch := model.NewBatch(len(names))
	if len(names) > 0 {
		if _, err := redis.StartRunLog(ctx, scope, model.ImageOperationWarmup, model.RunSourceManual); err != nil {
			log.Logger.Warningf("Failed to start the image warmup log: error=%v", err)
		}
	}
	for _, nodeName := range names {
		if ctx.Err() != nil {
			return batch.Result(ctx)
		}
		images := targetImages[nodeName]
		if err := task.EnqueuePrepullTargets(images, []string{nodeName}, form.PullPolicy, scope); err != nil {
			log.Logger.Warningf("Warmup enqueue failed: node=%s error=%v", nodeName, err)
			batch.Fail(nodeName, "enqueue", model.FailRetVal(i18n.Task.EnqueueError, "Node", nodeName, err))
			return batch.Result(ctx)
		}
		batch.Success(nodeName, "queued")
	}
	return batch.Result(ctx)
}
