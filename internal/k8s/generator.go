package k8s

import (
	"archive/zip"
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"maps"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	corev1 "k8s.io/api/core/v1"
	"k8s.io/apimachinery/pkg/util/intstr"

	"CBCTF/internal/config"
	gen "CBCTF/internal/generator"
	"CBCTF/internal/i18n"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
)

func GeneratorLabels(generator model.Generator, tags ...map[string]string) map[string]string {
	labels := map[string]string{
		"challenge_id": strconv.Itoa(int(generator.ChallengeID)),
		"generator_id": strconv.Itoa(int(generator.ID)),
	}
	if len(tags) > 0 {
		maps.Copy(labels, tags[0])
	}
	return labels
}

// StartGenerator creates the generator Pod; source decides the generator image
// and the mount directory. A contest uses the contest challenge copy, test
// mode the challenge library.
func StartGenerator(ctx context.Context, source model.GeneratorSource, generator model.Generator, progress *RunProgress) (*corev1.Pod, model.RetVal) {
	var (
		pod    *corev1.Pod
		ret    model.RetVal
		labels = GeneratorLabels(generator, map[string]string{RoleLabel: GeneratorPodTag})
	)
	if source.SourceImage() == "" {
		return nil, model.FailRetVal(i18n.Model.Challenge.EmptyImage, "Generator", fmt.Sprintf("generator_id=%d,source_id=%d", generator.ID, source.SourceID()), nil)
	}
	log.Logger.Debugf(
		"Creating generator pod: generator_id=%d name=%s source_id=%d image=%s",
		generator.ID, generator.Name, source.SourceID(), source.SourceImage(),
	)
	progress.Info("Creating the generator pod %s with the image %s", generator.Name, source.SourceImage())
	pod, ret = CreatePod(ctx, CreatePodOptions{
		Name:               generator.Name,
		Labels:             labels,
		ServiceAccountName: runtimeServiceAccount(),
		InitContainers: []corev1.Container{
			{
				Name:            "generator-install",
				Image:           config.Env.K8S.Generator.Image,
				ImagePullPolicy: corev1.PullIfNotPresent,
				Command:         []string{"/app/generator", "--install", "/generator/generator"},
				VolumeMounts:    []corev1.VolumeMount{{Name: "generator", MountPath: "/generator"}},
				Resources:       sidecarResources(),
			},
		},
		Containers: []corev1.Container{
			{
				Name:            "generator",
				Resources:       corev1.ResourceRequirements{Requests: workloadRequests(nil)},
				Image:           source.SourceImage(),
				ImagePullPolicy: corev1.PullIfNotPresent,
				Env:             []corev1.EnvVar{{Name: "CBCTF_GENERATOR_TOKEN", Value: generator.GeneratorToken}},
				ReadinessProbe: &corev1.Probe{
					HTTPGet: &corev1.HTTPGetAction{
						Path: "/ready",
						Port: intstr.FromInt32(gen.Port),
					},
					PeriodSeconds:  1,
					TimeoutSeconds: 1,
				},
				VolumeMounts: []corev1.VolumeMount{
					{Name: "generator", MountPath: "/generator", ReadOnly: true},
					{Name: "output", MountPath: "/root/mnt/attachments"},
					{
						Name:      nfsVolumeName,
						MountPath: "/root/mnt",
						SubPath: strings.TrimPrefix(
							strings.TrimPrefix(source.SourceDir(), config.Env.DataDir), "/",
						),
					},
				},
				WorkingDir: "/root",
				Command:    []string{"/generator/generator"},
			},
		},
		Volumes: []corev1.Volume{
			{Name: "generator", EmptyDir: &corev1.EmptyDirVolumeSource{}},
			{Name: "output", EmptyDir: &corev1.EmptyDirVolumeSource{}},
			{
				Name: nfsVolumeName,
				PersistentVolumeClaim: &corev1.PersistentVolumeClaimVolumeSource{
					ClaimName: nfsVolumeClaim,
				},
			},
		},
	})
	if !ret.OK {
		progress.Fail("Failed to create the generator pod: %v", ret)
		return nil, ret
	}
	log.Logger.Debugf("Created generator pod: generator_id=%d name=%s source_id=%d", generator.ID, generator.Name, source.SourceID())
	progress.Info("The generator pod %s is created", generator.Name)
	return pod, model.SuccessRetVal()
}

func StopGenerator(ctx context.Context, generator model.Generator, progress *RunProgress) model.RetVal {
	log.Logger.Debugf(
		"Deleting generator k8s resources: generator_id=%d name=%s challenge_id=%d",
		generator.ID, generator.Name, generator.ChallengeID,
	)
	progress.Info("Deleting the generator resources of %s", generator.Name)
	pod, ret := GetPod(ctx, generator.Name)
	if !ret.OK && ret.Msg != i18n.K8S.Pod.NotFound {
		progress.Fail("Failed to read the generator pod: %v", ret)
		return ret
	}
	if ret.OK {
		if pod == nil {
			return model.FailRetVal(i18n.K8S.Pod.NotFound, "Pod", generator.Name, errMissingPodLookup)
		}
		if !GeneratorOwnsPod(generator, pod) {
			return model.FailRetVal(i18n.K8S.Pod.DeleteError, "Pod", generator.Name, errGeneratorNotOwned)
		}
		progress.Info("Waiting for the generator pod to disappear")
		if ret := DeletePodAndWait(ctx, generator.Name, pod.UID); !ret.OK {
			progress.Fail("Failed to delete the generator pod: %v", ret)
			return ret
		}
		progress.Info("The generator pod is deleted")
	}
	labels := GeneratorLabels(generator, map[string]string{RoleLabel: GeneratorPodTag})
	if ret := DeleteServiceCollection(ctx, labels); !ret.OK {
		progress.Fail("Failed to delete the generator services: %v", ret)
		return ret
	}
	log.Logger.Debugf(
		"Deleted generator k8s resources: generator_id=%d name=%s challenge_id=%d",
		generator.ID, generator.Name, generator.ChallengeID,
	)
	progress.Info("The generator resources are deleted")
	return model.SuccessRetVal()
}

// GenAttachment streams a completed artifact directly from the generator runtime into an
// immutable cache path. The worker's output directory is local EmptyDir, so
// completion never depends on an NFS client's negative/attribute cache.
func GenAttachment(ctx context.Context, source model.GeneratorSource, generator model.Generator, teamID uint, flags []string) model.RetVal {
	log.Logger.Debugf("Running attachment generator: team_id=%d source_id=%d generator_id=%d", teamID, source.SourceID(), generator.ID)
	if err := generateAttachment(ctx, source, generator, teamID, flags); err != nil {
		if errors.Is(err, errGeneratorMissing) {
			return model.FailRetVal(i18n.K8S.Generator.NotFound, "Generator", generator.Name, nil)
		}
		return model.FailRetVal(i18n.Common.UnknownError, "Generator", generator.Name, err)
	}
	return model.SuccessRetVal()
}

var generatorHTTP = &http.Client{
	Timeout: 90 * time.Second,
	Transport: &http.Transport{
		Proxy:               nil,
		MaxIdleConns:        100,
		MaxIdleConnsPerHost: 2,
		IdleConnTimeout:     time.Minute,
	},
}
var errGeneratorMissing = errors.New("generator pod is missing")

// errGeneratorNotOwned marks a deletion that was refused because the Pod is
// not owned by the generator.
var errGeneratorNotOwned = errors.New("refusing to delete a Pod not owned by this generator")

func generateAttachment(ctx context.Context, source model.GeneratorSource, generator model.Generator, teamID uint, flags []string) error {
	pod, err := cachedPod(ctx, generator.Name)
	if err != nil {
		return err
	}
	if pod == nil {
		return errGeneratorMissing
	}
	if !GeneratorOwnsPod(generator, pod) || !podReady(pod) {
		return fmt.Errorf("generator is not ready")
	}
	if generator.GeneratorToken == "" {
		return fmt.Errorf("generator has no token")
	}
	revision := gen.SourceRevision(source.SourceGeneratorPath())
	destination := source.SourceAttachmentCachePathForRevision(teamID, flags, revision)
	body, err := json.Marshal(gen.Request{
		TeamID:         teamID,
		Flags:          flags,
		SourceRevision: revision,
	})
	if err != nil {
		return err
	}
	request, err := http.NewRequestWithContext(
		ctx,
		http.MethodPost,
		"http://"+net.JoinHostPort(pod.Status.PodIP, strconv.Itoa(gen.Port))+"/generate",
		bytes.NewReader(body),
	)
	if err != nil {
		return err
	}
	request.Header.Set("Authorization", "Bearer "+generator.GeneratorToken)
	request.Header.Set("Content-Type", "application/json")
	response, err := generatorHTTP.Do(request)
	if err != nil {
		return err
	}
	defer func(Body io.ReadCloser) {
		_ = Body.Close()
	}(response.Body)
	if response.StatusCode != http.StatusOK {
		return fmt.Errorf("generator returned HTTP %d", response.StatusCode)
	}
	if err = os.MkdirAll(filepath.Dir(destination), 0700); err != nil {
		return err
	}
	file, err := os.CreateTemp(filepath.Dir(destination), ".attachment-*")
	if err != nil {
		return err
	}
	defer func(name string) {
		_ = os.Remove(name)
	}(file.Name())
	defer func(file *os.File) {
		_ = file.Close()
	}(file)
	if _, err = io.Copy(file, response.Body); err != nil {
		return err
	}
	if err = file.Sync(); err != nil {
		return err
	}
	if err = file.Close(); err != nil {
		return err
	}
	archive, err := zip.OpenReader(file.Name())
	if err != nil {
		return fmt.Errorf("invalid generated ZIP: %w", err)
	}
	if err = archive.Close(); err != nil {
		return err
	}
	return os.Rename(file.Name(), destination)
}
