package k8s

import (
	"context"
	"fmt"

	batchv1 "k8s.io/api/batch/v1"
	corev1 "k8s.io/api/core/v1"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"

	"CBCTF/internal/i18n"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
	"CBCTF/internal/utils"
)

// defaultJobDeadlineSeconds bounds a Job that does not set its own deadline.
const defaultJobDeadlineSeconds = 600

type CreateJobOptions struct {
	Name               string
	Labels             map[string]string
	Images             []string
	PullPolicy         string
	SelectedNode       string
	ServiceAccountName string
	// ActiveDeadlineSeconds bounds the Job lifetime. Zero keeps the default.
	ActiveDeadlineSeconds int64
}

func CreateJob(ctx context.Context, options CreateJobOptions) (*batchv1.Job, model.RetVal) {
	var affinity *corev1.Affinity
	if options.SelectedNode != "" {
		affinity = &corev1.Affinity{
			NodeAffinity: &corev1.NodeAffinity{
				RequiredDuringSchedulingIgnoredDuringExecution: &corev1.NodeSelector{
					NodeSelectorTerms: []corev1.NodeSelectorTerm{{
						MatchFields: []corev1.NodeSelectorRequirement{{
							Key:      "metadata.name",
							Operator: corev1.NodeSelectorOpIn,
							Values:   []string{options.SelectedNode},
						}},
					}},
				},
			},
		}
	}
	containers := make([]corev1.Container, 0, len(options.Images))
	for _, image := range options.Images {
		containers = append(containers, corev1.Container{
			Name:            utils.RandHexStr(10),
			ImagePullPolicy: corev1.PullPolicy(options.PullPolicy),
			Image:           image,
			Command:         []string{"echo", "Success"},
			RestartPolicy:   new(corev1.ContainerRestartPolicyNever),
		})
	}
	deadline := options.ActiveDeadlineSeconds
	if deadline <= 0 {
		deadline = defaultJobDeadlineSeconds
	}
	job := &batchv1.Job{
		Name:      options.Name,
		Namespace: globalNamespace,
		Labels:    options.Labels,
		Spec: batchv1.JobSpec{
			BackoffLimit:            new(int32(0)),
			TTLSecondsAfterFinished: new(int32(0)),
			ActiveDeadlineSeconds:   new(deadline),
			Template: corev1.PodTemplateSpec{
				ObjectMeta: metav1.ObjectMeta{
					Labels:    options.Labels,
					Name:      fmt.Sprintf("image-puller-%s", utils.RandHexStr(5)),
					Namespace: globalNamespace,
				},
				Spec: corev1.PodSpec{
					AutomountServiceAccountToken: new(false),
					EnableServiceLinks:           new(false),
					Affinity:                     affinity,
					Containers:                   containers,
					ServiceAccountName:           options.ServiceAccountName,
					RestartPolicy:                corev1.RestartPolicyNever,
				},
			},
		},
	}
	job, err := kubeClient.BatchV1().Jobs(globalNamespace).Create(ctx, job, metav1.CreateOptions{})
	if err != nil {
		log.Logger.Warningf("Failed to create Job %s: %s", options.Name, err)
		return nil, model.FailRetVal(i18n.K8S.Job.CreateError, "Job", options.Name, err)
	}
	return job, model.SuccessRetVal()
}
