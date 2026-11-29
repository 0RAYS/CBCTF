package registry

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestDigestsFollowsTheTokenChallengeAndListsEveryManifest(t *testing.T) {
	const token = "token-1"
	var server *httptest.Server
	server = httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/token":
			if r.URL.Query().Get("scope") != "repository:team/app:pull" {
				w.WriteHeader(http.StatusBadRequest)
				return
			}
			_, _ = w.Write([]byte(`{"token":"` + token + `"}`))
		case "/v2/team/app/manifests/latest":
			if r.Header.Get("Authorization") != "Bearer "+token {
				w.Header().Set("WWW-Authenticate", `Bearer realm="`+server.URL+`/token",service="registry",scope="repository:team/app:pull"`)
				w.WriteHeader(http.StatusUnauthorized)
				return
			}
			w.Header().Set("Content-Type", mediaTypeImageIndex)
			w.Header().Set("Docker-Content-Digest", "sha256:index")
			_, _ = w.Write([]byte(`{"mediaType":"` + mediaTypeImageIndex + `","manifests":[{"digest":"sha256:amd64"},{"digest":"sha256:arm64"}]}`))
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	defer server.Close()
	previous := httpClient
	httpClient = server.Client()
	defer func() { httpClient = previous }()

	image := strings.TrimPrefix(server.URL, "https://") + "/team/app:latest"
	digests, err := Digests(context.Background(), image, Credentials{})
	if err != nil {
		t.Fatalf("resolve digests: %v", err)
	}
	want := []string{"sha256:index", "sha256:amd64", "sha256:arm64"}
	if len(digests) != len(want) {
		t.Fatalf("digests = %v, want %v", digests, want)
	}
	for i, digest := range want {
		if digests[i] != digest {
			t.Fatalf("digests = %v, want %v", digests, want)
		}
	}
}

func TestDigestsOfASingleManifestCarryTheConfigDigest(t *testing.T) {
	server := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", mediaTypeManifest)
		w.Header().Set("Docker-Content-Digest", "sha256:manifest")
		_, _ = w.Write([]byte(`{"mediaType":"` + mediaTypeManifest + `","config":{"digest":"sha256:config"}}`))
	}))
	defer server.Close()
	previous := httpClient
	httpClient = server.Client()
	defer func() { httpClient = previous }()

	image := strings.TrimPrefix(server.URL, "https://") + "/team/app:v1"
	digests, err := Digests(context.Background(), image, Credentials{})
	if err != nil {
		t.Fatalf("resolve digests: %v", err)
	}
	if len(digests) != 2 || digests[0] != "sha256:manifest" || digests[1] != "sha256:config" {
		t.Fatalf("digests = %v", digests)
	}
}

func TestDigestsOfAPinnedImageNeedNoRegistry(t *testing.T) {
	pinned := "sha256:" + strings.Repeat("a", 64)
	digests, err := Digests(context.Background(), "team/app@"+pinned, Credentials{})
	if err != nil {
		t.Fatalf("resolve digests: %v", err)
	}
	if len(digests) != 1 || digests[0] != pinned {
		t.Fatalf("digests = %v", digests)
	}
}
