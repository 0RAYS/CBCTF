package registry

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/distribution/reference"
)

// Credentials authenticate against a registry that does not serve an image anonymously.
type Credentials struct {
	Username string
	Password string
}

const (
	mediaTypeManifestList  = "application/vnd.docker.distribution.manifest.list.v2+json"
	mediaTypeImageIndex    = "application/vnd.oci.image.index.v1+json"
	mediaTypeManifest      = "application/vnd.docker.distribution.manifest.v2+json"
	mediaTypeImageManifest = "application/vnd.oci.image.manifest.v1+json"
)

// acceptTypes asks for every manifest flavor a registry may answer with.
var acceptTypes = strings.Join([]string{
	mediaTypeManifestList,
	mediaTypeImageIndex,
	mediaTypeManifest,
	mediaTypeImageManifest,
}, ", ")

// httpClient talks to the registries.
var httpClient = &http.Client{Timeout: 10 * time.Second}

// Host returns the host the manifest API of an image lives on.
func Host(image string) (string, error) {
	named, err := reference.ParseNormalizedNamed(image)
	if err != nil {
		return "", fmt.Errorf("parse image %s: %w", image, err)
	}
	host := reference.Domain(named)
	if host == "docker.io" {
		return "registry-1.docker.io", nil
	}
	return host, nil
}

// Digests returns the digests the tag of an image points to: the digest of the
// tag itself and the digests of the manifests the tag lists. A node image is
// the one the tag serves when its digest is one of them.
func Digests(ctx context.Context, image string, credentials Credentials) ([]string, error) {
	named, err := reference.ParseNormalizedNamed(image)
	if err != nil {
		return nil, fmt.Errorf("parse image %s: %w", image, err)
	}
	if canonical, ok := named.(reference.Canonical); ok {
		return []string{canonical.Digest().String()}, nil
	}
	named = reference.TagNameOnly(named)
	tagged, ok := named.(reference.Tagged)
	if !ok {
		return nil, fmt.Errorf("image %s has no tag", image)
	}
	host := reference.Domain(named)
	if host == "docker.io" {
		host = "registry-1.docker.io"
	}
	manifestURL := fmt.Sprintf("https://%s/v2/%s/manifests/%s", host, reference.Path(named), tagged.Tag())
	body, header, err := fetchManifest(ctx, manifestURL, credentials)
	if err != nil {
		return nil, err
	}
	digests := make([]string, 0, 4)
	if digest := header.Get("Docker-Content-Digest"); digest != "" {
		digests = append(digests, digest)
	}
	var manifest struct {
		Manifests []struct {
			Digest string `json:"digest"`
		} `json:"manifests"`
		Config struct {
			Digest string `json:"digest"`
		} `json:"config"`
	}
	if err := json.Unmarshal(body, &manifest); err != nil {
		return nil, fmt.Errorf("parse manifest of %s: %w", image, err)
	}
	if len(manifest.Manifests) == 0 {
		// A single manifest: some runtimes report the digest of its config.
		if manifest.Config.Digest != "" {
			digests = append(digests, manifest.Config.Digest)
		}
		return digests, nil
	}
	for _, entry := range manifest.Manifests {
		digests = append(digests, entry.Digest)
	}
	return digests, nil
}

// fetchManifest requests a manifest and follows the token challenge of the registry.
func fetchManifest(ctx context.Context, manifestURL string, credentials Credentials) ([]byte, http.Header, error) {
	authorization := ""
	if credentials.Username != "" || credentials.Password != "" {
		authorization = "Basic " + base64.StdEncoding.EncodeToString([]byte(credentials.Username+":"+credentials.Password))
	}
	body, header, err := requestManifest(ctx, manifestURL, authorization)
	if err != nil {
		return nil, nil, err
	}
	if body != nil {
		return body, header, nil
	}
	challenge := header.Get("WWW-Authenticate")
	if !strings.HasPrefix(strings.ToLower(challenge), "bearer ") {
		return nil, nil, fmt.Errorf("registry %s requires authentication", manifestURL)
	}
	token, err := pullToken(ctx, challenge)
	if err != nil {
		return nil, nil, err
	}
	return requestManifest(ctx, manifestURL, "Bearer "+token)
}

// requestManifest returns the manifest body, or the header of a rejected request.
func requestManifest(ctx context.Context, manifestURL string, authorization string) ([]byte, http.Header, error) {
	request, err := http.NewRequestWithContext(ctx, http.MethodGet, manifestURL, nil)
	if err != nil {
		return nil, nil, err
	}
	request.Header.Set("Accept", acceptTypes)
	if authorization != "" {
		request.Header.Set("Authorization", authorization)
	}
	response, err := httpClient.Do(request)
	if err != nil {
		return nil, nil, err
	}
	defer func(Body io.ReadCloser) {
		_ = Body.Close()
	}(response.Body)
	body, err := io.ReadAll(io.LimitReader(response.Body, 8<<20))
	if err != nil {
		return nil, nil, err
	}
	if response.StatusCode == http.StatusUnauthorized {
		return nil, response.Header, nil
	}
	if response.StatusCode != http.StatusOK {
		return nil, nil, fmt.Errorf("registry %s answered %s", manifestURL, response.Status)
	}
	return body, response.Header, nil
}

// pullToken exchanges the challenge of a registry for a pull token.
func pullToken(ctx context.Context, challenge string) (string, error) {
	params := parseChallenge(challenge)
	realm := params["realm"]
	if realm == "" {
		return "", fmt.Errorf("registry challenge %q has no realm", challenge)
	}
	endpoint, err := url.Parse(realm)
	if err != nil {
		return "", err
	}
	query := endpoint.Query()
	for _, key := range []string{"service", "scope"} {
		if value := params[key]; value != "" {
			query.Set(key, value)
		}
	}
	endpoint.RawQuery = query.Encode()
	request, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint.String(), nil)
	if err != nil {
		return "", err
	}
	response, err := httpClient.Do(request)
	if err != nil {
		return "", err
	}
	defer func(Body io.ReadCloser) {
		_ = Body.Close()
	}(response.Body)
	body, err := io.ReadAll(io.LimitReader(response.Body, 1<<20))
	if err != nil {
		return "", err
	}
	if response.StatusCode != http.StatusOK {
		return "", fmt.Errorf("token endpoint %s answered %s", endpoint.Redacted(), response.Status)
	}
	var payload struct {
		Token       string `json:"token"`
		AccessToken string `json:"access_token"`
	}
	if err := json.Unmarshal(body, &payload); err != nil {
		return "", fmt.Errorf("parse token of %s: %w", endpoint.Redacted(), err)
	}
	if payload.Token != "" {
		return payload.Token, nil
	}
	if payload.AccessToken != "" {
		return payload.AccessToken, nil
	}
	return "", fmt.Errorf("token endpoint %s returned no token", endpoint.Redacted())
}

// parseChallenge reads the parameters of an authentication challenge.
func parseChallenge(challenge string) map[string]string {
	params := map[string]string{}
	_, values, _ := strings.Cut(challenge, " ")
	for _, part := range splitChallengeValues(values) {
		key, value, ok := strings.Cut(part, "=")
		if !ok {
			continue
		}
		params[strings.ToLower(strings.TrimSpace(key))] = strings.Trim(strings.TrimSpace(value), `"`)
	}
	return params
}

// splitChallengeValues splits a challenge on the commas that separate its parameters.
func splitChallengeValues(values string) []string {
	parts := make([]string, 0, 4)
	current := strings.Builder{}
	quoted := false
	for _, char := range values {
		switch {
		case char == '"':
			quoted = !quoted
			current.WriteRune(char)
		case char == ',' && !quoted:
			parts = append(parts, current.String())
			current.Reset()
		default:
			current.WriteRune(char)
		}
	}
	if current.Len() > 0 {
		parts = append(parts, current.String())
	}
	return parts
}
