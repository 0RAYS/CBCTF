package task

import (
	"context"
	"errors"
	"slices"
	"time"

	"github.com/hibiken/asynq"
	corev1 "k8s.io/api/core/v1"

	"CBCTF/internal/k8s"
	"CBCTF/internal/model"
)

const prepullTaskType = "tasks:prepull"

// PrepullPayload carries the targets and the scope of one warmup run.
type PrepullPayload struct {
	Images     []string
	Nodes      []string
	PullPolicy string
	Scope      string
}

// EnqueuePrepullTask starts a background warmup that no page reports on.
func EnqueuePrepullTask(images []string) error {
	return EnqueuePrepullTargets(images, nil, "IfNotPresent", "")
}

// EnqueuePrepullTargets starts a warmup for the given nodes. The scope tells
// the run which log reports its progress.
func EnqueuePrepullTargets(images, nodes []string, pullPolicy, scope string) error {
	images = slices.Clone(images)
	for i, image := range images {
		images[i] = k8s.NormalizeImage(image)
	}
	slices.Sort(images)
	images = slices.DeleteFunc(slices.Compact(images), func(s string) bool { return s == "" })
	if len(images) == 0 {
		return nil
	}
	nodes = slices.Clone(nodes)
	slices.Sort(nodes)
	options := []asynq.Option{asynq.MaxRetry(2), asynq.Timeout(11 * time.Minute)}
	if pullPolicy != string(corev1.PullAlways) {
		options = append(options, asynq.Unique(15*time.Minute))
	}
	_, err := enqueueMsgpackTask(prepullTaskType, PrepullPayload{
		Images:     images,
		Nodes:      slices.Compact(nodes),
		PullPolicy: pullPolicy,
		Scope:      scope,
	}, options...)
	if errors.Is(err, asynq.ErrDuplicateTask) {
		return nil
	}
	return err
}

func HandlePrepullTask(ctx context.Context, t *asynq.Task) error {
	payload, err := decodeMsgpackTask[PrepullPayload](t)
	if err != nil {
		return err
	}
	ctx, cancel := context.WithTimeout(ctx, 10*time.Minute)
	defer cancel()
	progress := k8s.NewImageProgress(ctx, payload.Scope, model.ImageOperationWarmup)
	progress.Track()
	defer progress.Finish()
	err = k8s.PrepullImages(ctx, payload.Images, payload.Nodes, payload.PullPolicy, progress)
	if _, ok := errors.AsType[*k8s.PartialPrepullError](err); ok {
		return errors.Join(err, asynq.SkipRetry)
	}
	return err
}
