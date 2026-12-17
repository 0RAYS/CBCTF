package k8s

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"net/url"
	"strings"

	corev1 "k8s.io/api/core/v1"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"

	"CBCTF/internal/config"
	"CBCTF/internal/registry"
)

// RegistryAuth returns the credentials of the image pull secret, grouped by
// the registry host they belong to.
func RegistryAuth(ctx context.Context) (map[string]registry.Credentials, error) {
	auths := map[string]registry.Credentials{}
	name := config.Get().K8S.ImagePullSecret
	if name == "" {
		return auths, nil
	}
	secret, err := kubeClient.CoreV1().Secrets(globalNamespace).Get(ctx, name, metav1.GetOptions{})
	if err != nil {
		return auths, err
	}
	data, ok := secret.Data[corev1.DockerConfigJsonKey]
	if !ok {
		return auths, fmt.Errorf("secret %s has no docker config", name)
	}
	var dockerConfig struct {
		Auths map[string]struct {
			Username string `json:"username"`
			Password string `json:"password"`
			Auth     string `json:"auth"`
		} `json:"auths"`
	}
	if err := json.Unmarshal(data, &dockerConfig); err != nil {
		return auths, err
	}
	for key, auth := range dockerConfig.Auths {
		username, password := auth.Username, auth.Password
		if username == "" && auth.Auth != "" {
			decoded, err := base64.StdEncoding.DecodeString(auth.Auth)
			if err != nil {
				continue
			}
			username, password, _ = strings.Cut(string(decoded), ":")
		}
		auths[registryHost(key)] = registry.Credentials{Username: username, Password: password}
	}
	return auths, nil
}

// registryHost reads the host of a docker config entry, which may be a URL.
func registryHost(key string) string {
	if !strings.Contains(key, "://") {
		return strings.TrimSuffix(key, "/")
	}
	parsed, err := url.Parse(key)
	if err != nil {
		return key
	}
	return parsed.Host
}
