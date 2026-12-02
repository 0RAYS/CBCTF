package registry

import (
	"context"
	"errors"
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

// failingTransport breaks the first calls and then hands the request over.
type failingTransport struct {
	calls   int
	failFor int
	base    http.RoundTripper
}

func (t *failingTransport) RoundTrip(request *http.Request) (*http.Response, error) {
	t.calls++
	if t.calls <= t.failFor {
		return nil, errors.New("connection reset by peer")
	}
	return t.base.RoundTrip(request)
}

// A registry that breaks a request is asked again, because one broken answer
// says nothing about the image the registry serves.
func TestDigestsAsksABrokenRegistryAgain(t *testing.T) {
	server := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Docker-Content-Digest", "sha256:manifest")
		_, _ = w.Write([]byte(`{"mediaType":"` + mediaTypeManifest + `","config":{"digest":"sha256:config"}}`))
	}))
	defer server.Close()
	transport := &failingTransport{failFor: 1, base: server.Client().Transport}
	previous := httpClient
	httpClient = &http.Client{Transport: transport}
	defer func() { httpClient = previous }()

	image := strings.TrimPrefix(server.URL, "https://") + "/team/app:v1"
	digests, err := Digests(context.Background(), image, Credentials{})
	if err != nil {
		t.Fatalf("resolve digests: %v", err)
	}
	if len(digests) != 2 || digests[0] != "sha256:manifest" {
		t.Fatalf("digests = %v", digests)
	}
	if transport.calls < 2 {
		t.Fatalf("calls = %d, want the registry to be asked again", transport.calls)
	}
}

// A registry that refuses to answer is marked as unreachable, so the caller
// tells it apart from a registry that answered.
func TestDigestsMarkAnUnreachableRegistry(t *testing.T) {
	server := httptest.NewTLSServer(http.HandlerFunc(func(http.ResponseWriter, *http.Request) {}))
	image := strings.TrimPrefix(server.URL, "https://") + "/team/app:v1"
	server.Close()

	previous := httpClient
	httpClient = &http.Client{Transport: &failingTransport{failFor: attempts, base: http.DefaultTransport}}
	defer func() { httpClient = previous }()

	_, err := Digests(context.Background(), image, Credentials{})
	if !errors.Is(err, ErrUnreachable) {
		t.Fatalf("error = %v, want %v", err, ErrUnreachable)
	}
}

// A registry that answers with a refusal is not asked again, because its
// answer is final.
func TestDigestsDoNotAskARefusingRegistryAgain(t *testing.T) {
	calls := 0
	server := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		calls++
		w.WriteHeader(http.StatusNotFound)
	}))
	defer server.Close()
	previous := httpClient
	httpClient = server.Client()
	defer func() { httpClient = previous }()

	image := strings.TrimPrefix(server.URL, "https://") + "/team/app:v1"
	_, err := Digests(context.Background(), image, Credentials{})
	if err == nil {
		t.Fatal("a refusing registry must fail the lookup")
	}
	if errors.Is(err, ErrUnreachable) {
		t.Fatalf("error = %v, want a refusal instead of %v", err, ErrUnreachable)
	}
	if calls != 1 {
		t.Fatalf("calls = %d, want one call", calls)
	}
}
