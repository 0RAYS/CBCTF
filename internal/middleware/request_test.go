package middleware

import (
	"bytes"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"

	"CBCTF/internal/config"
	"CBCTF/internal/model"
	"CBCTF/internal/utils"
)

func withContest(contest model.Contest) gin.HandlerFunc {
	return func(ctx *gin.Context) {
		ctx.Set("Contest", contest)
		ctx.Next()
	}
}

func withChallenge(challenge model.Challenge) gin.HandlerFunc {
	return func(ctx *gin.Context) {
		ctx.Set("Challenge", challenge)
		ctx.Next()
	}
}

func TestContestStatus(t *testing.T) {
	now := time.Now()
	coming := model.Contest{Start: now.Add(time.Hour), Duration: time.Hour}
	running := model.Contest{Start: now.Add(-time.Hour), Duration: 2 * time.Hour}
	paused := model.Contest{Start: now.Add(-time.Hour), Duration: 2 * time.Hour, Paused: true}
	over := model.Contest{Start: now.Add(-2 * time.Hour), Duration: time.Hour}

	cases := []struct {
		name    string
		contest model.Contest
		guard   gin.HandlerFunc
		pass    bool
	}{
		{"coming passes the coming guard", coming, ContestIsComing, true},
		{"coming fails the running guard", coming, ContestIsRunning, false},
		{"coming passes the not-over guard", coming, ContestIsNotOver, true},
		{"running passes the running guard", running, ContestIsRunning, true},
		{"running passes the not-over guard", running, ContestIsNotOver, true},
		{"running passes the not-coming guard", running, ContestIsNotComing, true},
		{"paused fails the not-over guard", paused, ContestIsNotOver, false},
		{"over passes the not-coming guard", over, ContestIsNotComing, true},
		{"over fails the not-over guard", over, ContestIsNotOver, false},
		{"over fails the running guard", over, ContestIsRunning, false},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			_, passed := serve(t, http.MethodGet, "/contests/:contestID", httptest.NewRequest(http.MethodGet, "/contests/1", nil),
				withContest(tc.contest), tc.guard)
			if passed != tc.pass {
				t.Fatalf("status %s: passed=%v, want %v", tc.contest.Status(), passed, tc.pass)
			}
		})
	}
}

func TestCheckLeaderboardVisible(t *testing.T) {
	_, passed := serve(t, http.MethodGet, "/leaderboard", httptest.NewRequest(http.MethodGet, "/leaderboard", nil),
		withContest(model.Contest{}), CheckLeaderboardVisible)
	if !passed {
		t.Fatal("a visible leaderboard must pass")
	}
	recorder, passed := serve(t, http.MethodGet, "/leaderboard", httptest.NewRequest(http.MethodGet, "/leaderboard", nil),
		withContest(model.Contest{LeaderboardHidden: true}), CheckLeaderboardVisible)
	if passed || responseCode(t, recorder) != http.StatusForbidden {
		t.Fatalf("a hidden leaderboard: passed=%v code=%d", passed, responseCode(t, recorder))
	}
}

func TestCheckChallengeType(t *testing.T) {
	_, passed := serve(t, http.MethodGet, "/challenges/:challengeID", httptest.NewRequest(http.MethodGet, "/challenges/1", nil),
		withChallenge(model.Challenge{Type: model.DynamicChallengeType}), CheckChallengeType(model.DynamicChallengeType))
	if !passed {
		t.Fatal("the expected challenge type must pass")
	}
	recorder, passed := serve(t, http.MethodGet, "/challenges/:challengeID", httptest.NewRequest(http.MethodGet, "/challenges/1", nil),
		withChallenge(model.Challenge{Type: model.StaticChallengeType}), CheckChallengeType(model.DynamicChallengeType))
	if passed || responseCode(t, recorder) != http.StatusBadRequest {
		t.Fatalf("another challenge type: passed=%v code=%d", passed, responseCode(t, recorder))
	}
}

func TestTraceID(t *testing.T) {
	ctx, _ := gin.CreateTestContext(httptest.NewRecorder())
	if GetTraceID(ctx) != "" {
		t.Fatal("a request without the middleware carries a trace id")
	}
	SetTrace(ctx)
	if trace := GetTraceID(ctx); len(trace) != len(utils.UUID()) {
		t.Fatalf("trace id %q is not a UUID", trace)
	}
}

func TestRequestToken(t *testing.T) {
	request := httptest.NewRequest(http.MethodGet, "/", nil)
	request.Header.Set("Authorization", "Bearer header-token")
	ctx, _ := gin.CreateTestContext(httptest.NewRecorder())
	ctx.Request = request
	if got := requestToken(ctx); got != "header-token" {
		t.Fatalf("bearer token: %q", got)
	}
	request.AddCookie(&http.Cookie{Name: TokenCookieName, Value: "cookie-token"})
	if got := requestToken(ctx); got != "cookie-token" {
		t.Fatalf("the cookie must win: %q", got)
	}
	for _, header := range []string{"", "Basic dXNlcjpwYXNz", "Bearer"} {
		request := httptest.NewRequest(http.MethodGet, "/", nil)
		request.Header.Set("Authorization", header)
		ctx, _ := gin.CreateTestContext(httptest.NewRecorder())
		ctx.Request = request
		if got := requestToken(ctx); got != "" {
			t.Fatalf("header %q must not carry a token: %q", header, got)
		}
	}
}

// limitedRoute returns a limited route of the requested kind, so the test does
// not depend on one entry of the declared limits.
func limitedRoute(t *testing.T, protected bool) model.RouteRateLimit {
	t.Helper()
	for _, limit := range model.RouteRateLimits {
		if model.IsProtectedRoute(limit.Method, limit.Path) == protected {
			return limit
		}
	}
	t.Fatalf("no limited route is protected=%v", protected)
	return model.RouteRateLimit{}
}

func TestRateLimitSubject(t *testing.T) {
	previous := config.Get().Gin.JWT.Secret
	config.Get().Gin.JWT.Secret = "rate-limit-test-secret"
	t.Cleanup(func() { config.Get().Gin.JWT.Secret = previous })
	token, err := utils.GenerateToken(7, "alice", config.Get().Gin.JWT.Secret, 1)
	if err != nil {
		t.Fatal(err)
	}

	subject := func(limit model.RouteRateLimit, authorization string) string {
		// The route pattern addresses the handler, a concrete URL reaches it.
		segments := strings.Split(limit.Path, "/")
		for i, segment := range segments {
			if strings.HasPrefix(segment, ":") {
				segments[i] = "1"
			}
		}
		request := httptest.NewRequest(limit.Method, strings.Join(segments, "/"), nil)
		if authorization != "" {
			request.Header.Set("Authorization", authorization)
		}
		var got string
		serve(t, limit.Method, limit.Path, request, func(ctx *gin.Context) {
			got = rateLimitSubject(ctx, model.RateLimitSubjectAuto)
		})
		return got
	}

	protected := limitedRoute(t, true)
	if got := subject(protected, "Bearer "+token); got != "user:7" {
		t.Fatalf("authenticated caller of a protected route: %q", got)
	}
	if got := subject(protected, ""); got != "ip:192.0.2.1" {
		t.Fatalf("anonymous caller of a protected route: %q", got)
	}
	if got := subject(protected, "Bearer not-a-token"); got != "ip:192.0.2.1" {
		t.Fatalf("caller with an invalid token: %q", got)
	}
	if got := subject(limitedRoute(t, false), "Bearer "+token); got != "ip:192.0.2.1" {
		t.Fatalf("a public route counts per IP: %q", got)
	}
}

func TestLimitUploadSize(t *testing.T) {
	multipartBody := func(t *testing.T, size int) (*bytes.Buffer, string) {
		t.Helper()
		var body bytes.Buffer
		writer := multipart.NewWriter(&body)
		part, err := writer.CreateFormFile("file", "payload.bin")
		if err != nil {
			t.Fatal(err)
		}
		if _, err := part.Write(bytes.Repeat([]byte("a"), size)); err != nil {
			t.Fatal(err)
		}
		if err := writer.Close(); err != nil {
			t.Fatal(err)
		}
		return &body, writer.Boundary()
	}
	upload := func(t *testing.T, size int, limit int64, contentLength int64) (*httptest.ResponseRecorder, bool) {
		t.Helper()
		body, boundary := multipartBody(t, size)
		request := httptest.NewRequest(http.MethodPost, "/upload", body)
		request.Header.Set("Content-Type", "multipart/form-data; boundary="+boundary)
		request.ContentLength = contentLength
		return serve(t, http.MethodPost, "/upload", request, LimitUploadSize(limit))
	}

	recorder, passed := upload(t, 4096, 1024, 4096)
	if passed || responseCode(t, recorder) != http.StatusRequestEntityTooLarge {
		t.Fatalf("an oversized body: passed=%v code=%d", passed, responseCode(t, recorder))
	}
	recorder, passed = upload(t, 4096, 1024, -1)
	if passed || responseCode(t, recorder) != http.StatusRequestEntityTooLarge {
		t.Fatalf("a chunked oversized body: passed=%v code=%d", passed, responseCode(t, recorder))
	}
	if _, passed = upload(t, 64, 1<<20, -1); !passed {
		t.Fatal("a body inside the limit must pass")
	}
	if _, passed = upload(t, 4096, 0, 4096); !passed {
		t.Fatal("a disabled limit must pass")
	}
}

func TestRecovery(t *testing.T) {
	recorder := httptest.NewRecorder()
	router := gin.New()
	router.Use(Recovery)
	router.GET("/boom", func(*gin.Context) { panic("boom") })
	router.GET("/fine", func(ctx *gin.Context) { ctx.Status(http.StatusNoContent) })
	router.ServeHTTP(recorder, httptest.NewRequest(http.MethodGet, "/boom", nil))
	if responseCode(t, recorder) != http.StatusInternalServerError {
		t.Fatalf("a panicking handler answered %q", recorder.Body.String())
	}
	recorder = httptest.NewRecorder()
	router.ServeHTTP(recorder, httptest.NewRequest(http.MethodGet, "/fine", nil))
	if recorder.Code != http.StatusNoContent {
		t.Fatalf("a healthy handler answered %d", recorder.Code)
	}
}

func TestCors(t *testing.T) {
	previous := config.Get().Gin.AllowedOrigins
	config.Get().Gin.AllowedOrigins = []string{"https://ctf.example.com"}
	t.Cleanup(func() { config.Get().Gin.AllowedOrigins = previous })

	recorder, passed := serve(t, http.MethodGet, "/", httptest.NewRequest(http.MethodGet, "/", nil), Cors())
	if !passed {
		t.Fatal("a request without an origin must pass")
	}
	request := httptest.NewRequest(http.MethodGet, "/", nil)
	request.Header.Set("Origin", "https://ctf.example.com")
	recorder, _ = serve(t, http.MethodGet, "/", request, Cors())
	if got := recorder.Header().Get("Access-Control-Allow-Origin"); got != "https://ctf.example.com" {
		t.Fatalf("allowed origin: %q", got)
	}
	request = httptest.NewRequest(http.MethodGet, "/", nil)
	request.Header.Set("Origin", "https://evil.example.com")
	recorder, _ = serve(t, http.MethodGet, "/", request, Cors())
	if got := recorder.Header().Get("Access-Control-Allow-Origin"); got != "" {
		t.Fatalf("an origin outside the configuration must not be allowed: %q", got)
	}
}
