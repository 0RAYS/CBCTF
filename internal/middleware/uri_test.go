package middleware

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"

	"github.com/gin-gonic/gin"

	"CBCTF/internal/db"
	"CBCTF/internal/i18n"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
)

func TestMain(m *testing.M) {
	gin.SetMode(gin.TestMode)
	i18n.Init()
	log.Init()
	os.Exit(m.Run())
}

// serve runs the handlers in front of a final handler that records whether the
// chain reached it.
func serve(t *testing.T, method, path string, request *http.Request, handlers ...gin.HandlerFunc) (*httptest.ResponseRecorder, bool) {
	t.Helper()
	gin.SetMode(gin.TestMode)
	recorder := httptest.NewRecorder()
	passed := false
	router := gin.New()
	router.Handle(method, path, append(handlers, func(*gin.Context) { passed = true })...)
	router.ServeHTTP(recorder, request)
	return recorder, passed
}

// responseCode reads the code the platform answers with, which travels in the
// body of an always successful HTTP response.
func responseCode(t *testing.T, recorder *httptest.ResponseRecorder) int {
	t.Helper()
	var body struct {
		Code int `json:"code"`
	}
	if err := json.Unmarshal(recorder.Body.Bytes(), &body); err != nil {
		t.Fatalf("response %q: %v", recorder.Body.String(), err)
	}
	return body.Code
}

type fakeRepo[T any] struct {
	value   T
	ret     model.RetVal
	ids     []uint
	options []db.GetOptions
}

func (f *fakeRepo[T]) GetByID(id uint, options ...db.GetOptions) (T, model.RetVal) {
	f.ids = append(f.ids, id)
	f.options = append(f.options, options...)
	return f.value, f.ret
}

type fakeRandRepo[T any] struct {
	value   T
	ret     model.RetVal
	randIDs []string
}

func (f *fakeRandRepo[T]) GetByRandID(randID string, options ...db.GetOptions) (T, model.RetVal) {
	f.randIDs = append(f.randIDs, randID)
	return f.value, f.ret
}

func TestGetResourceWithoutTheMiddleware(t *testing.T) {
	gin.SetMode(gin.TestMode)
	ctx, _ := gin.CreateTestContext(httptest.NewRecorder())
	if got := GetTeam(ctx); got.ID != 0 {
		t.Fatalf("a request without the middleware carries team %+v", got)
	}
	ctx.Set("Team", "not a team")
	if got := GetTeam(ctx); got.ID != 0 {
		t.Fatalf("a value of another type must read as the zero value, got %+v", got)
	}
	ctx.Set("Team", nil)
	if got := GetTeam(ctx); got.ID != 0 {
		t.Fatalf("a nil value must read as the zero value, got %+v", got)
	}
	ctx.Set("Team", model.Team{BaseModel: model.BaseModel{ID: 7}})
	if got := GetTeam(ctx); got.ID != 7 {
		t.Fatalf("stored team: %+v", got)
	}
}

func TestOwnedByContest(t *testing.T) {
	cases := []struct {
		contestID uint
		resource  uint
		want      bool
	}{
		{0, 5, true},
		{3, 3, true},
		{3, 5, false},
	}
	for _, tc := range cases {
		contest := model.Contest{BaseModel: model.BaseModel{ID: tc.contestID}}
		if got := ownedByContest(contest, tc.resource); got != tc.want {
			t.Errorf("contest %d, resource %d: got %v, want %v", tc.contestID, tc.resource, got, tc.want)
		}
	}
}

func TestOwnedByNullableContest(t *testing.T) {
	cases := []struct {
		contestID uint
		resource  sql.Null[uint]
		want      bool
	}{
		{0, sql.Null[uint]{}, true},
		{3, sql.Null[uint]{V: 3, Valid: true}, true},
		{3, sql.Null[uint]{}, false},
		{3, sql.Null[uint]{V: 5, Valid: true}, false},
	}
	for _, tc := range cases {
		contest := model.Contest{BaseModel: model.BaseModel{ID: tc.contestID}}
		if got := ownedByNullableContest(contest, tc.resource); got != tc.want {
			t.Errorf("contest %d, resource %+v: got %v, want %v", tc.contestID, tc.resource, got, tc.want)
		}
	}
}

func TestURIUint(t *testing.T) {
	cases := []struct {
		raw  string
		want uint
		ok   bool
	}{
		{"7", 7, true},
		{"0", 0, false},
		{"abc", 0, false},
		{"-1", 0, false},
		{"18446744073709551616", 0, false},
	}
	for _, tc := range cases {
		var got uint
		var ok bool
		recorder, passed := serve(t, http.MethodGet, "/items/:itemID", httptest.NewRequest(http.MethodGet, "/items/"+tc.raw, nil),
			func(ctx *gin.Context) { got, ok = uriUint(ctx, "itemID", "Item", "item_id") })
		if ok != tc.ok || got != tc.want {
			t.Errorf("%q: got (%d, %v), want (%d, %v)", tc.raw, got, ok, tc.want, tc.ok)
		}
		if passed != tc.ok {
			t.Errorf("%q: chain continued=%v, want %v", tc.raw, passed, tc.ok)
		}
		if !tc.ok && responseCode(t, recorder) != http.StatusBadRequest {
			t.Errorf("%q: response code %d", tc.raw, responseCode(t, recorder))
		}
	}
}

func TestURIString(t *testing.T) {
	paramContext := func(value string) (*gin.Context, *httptest.ResponseRecorder) {
		recorder := httptest.NewRecorder()
		ctx, _ := gin.CreateTestContext(recorder)
		ctx.Request = httptest.NewRequest(http.MethodGet, "/items/"+value, nil)
		ctx.Params = gin.Params{{Key: "itemID", Value: value}}
		return ctx, recorder
	}

	ctx, _ := paramContext("abc")
	got, ok := uriString(ctx, "itemID", "Item", "item_id")
	if !ok || got != "abc" || ctx.IsAborted() {
		t.Fatalf("got %q, ok=%v, aborted=%v", got, ok, ctx.IsAborted())
	}
	ctx, recorder := paramContext("")
	if _, ok := uriString(ctx, "itemID", "Item", "item_id"); ok || !ctx.IsAborted() {
		t.Fatalf("an empty path parameter must be rejected: ok=%v aborted=%v", ok, ctx.IsAborted())
	}
	if responseCode(t, recorder) != http.StatusBadRequest {
		t.Fatalf("response code %d", responseCode(t, recorder))
	}
}

func TestLoadByID(t *testing.T) {
	repo := &fakeRepo[model.Team]{value: model.Team{BaseModel: model.BaseModel{ID: 7}}, ret: model.SuccessRetVal()}
	var stored model.Team
	_, passed := serve(t, http.MethodGet, "/teams/:teamID", httptest.NewRequest(http.MethodGet, "/teams/7", nil),
		func(ctx *gin.Context) {
			if !loadByID(ctx, "Team", "teamID", "Team", "team_id", repo, db.GetOptions{Deleted: true}) {
				t.Error("a stored team must load")
			}
			stored = GetTeam(ctx)
		})
	if !passed || stored.ID != 7 || len(repo.ids) != 1 || repo.ids[0] != 7 {
		t.Fatalf("loaded %+v, ids %v, passed=%v", stored, repo.ids, passed)
	}
	if len(repo.options) != 1 || !repo.options[0].Deleted {
		t.Fatalf("the lookup options did not reach the repository: %+v", repo.options)
	}

	repo = &fakeRepo[model.Team]{ret: model.FailRetVal("model.notFound", "Team", "team_id=7", nil)}
	recorder, passed := serve(t, http.MethodGet, "/teams/:teamID", httptest.NewRequest(http.MethodGet, "/teams/7", nil),
		func(ctx *gin.Context) {
			if loadByID(ctx, "Team", "teamID", "Team", "team_id", repo) {
				t.Error("a failed lookup must not continue")
			}
			if GetTeam(ctx).ID != 0 {
				t.Error("a failed lookup must not store a resource")
			}
		})
	if passed || responseCode(t, recorder) != http.StatusNotFound {
		t.Fatalf("failed lookup: passed=%v code=%d", passed, responseCode(t, recorder))
	}

	repo = &fakeRepo[model.Team]{ret: model.SuccessRetVal()}
	_, passed = serve(t, http.MethodGet, "/teams/:teamID", httptest.NewRequest(http.MethodGet, "/teams/zero", nil),
		func(ctx *gin.Context) { loadByID(ctx, "Team", "teamID", "Team", "team_id", repo) })
	if passed || len(repo.ids) != 0 {
		t.Fatalf("an invalid parameter reached the repository: ids %v, passed=%v", repo.ids, passed)
	}
}

func TestLoadByRandID(t *testing.T) {
	repo := &fakeRandRepo[model.File]{value: model.File{BaseModel: model.BaseModel{ID: 3}}, ret: model.SuccessRetVal()}
	var stored model.File
	_, passed := serve(t, http.MethodGet, "/files/:fileID", httptest.NewRequest(http.MethodGet, "/files/rand-3", nil),
		func(ctx *gin.Context) {
			if !loadByRandID(ctx, "File", "fileID", "File", "file_id", repo) {
				t.Error("a stored file must load")
			}
			stored = GetFile(ctx)
		})
	if !passed || stored.ID != 3 || len(repo.randIDs) != 1 || repo.randIDs[0] != "rand-3" {
		t.Fatalf("loaded %+v, rand ids %v, passed=%v", stored, repo.randIDs, passed)
	}
}

func TestFullAccess(t *testing.T) {
	var granted bool
	_, passed := serve(t, http.MethodGet, "/", httptest.NewRequest(http.MethodGet, "/", nil),
		SetFullAccess, func(ctx *gin.Context) { granted = IsFullAccess(ctx) })
	if !passed || !granted {
		t.Fatalf("full access: granted=%v passed=%v", granted, passed)
	}
	granted = true
	_, passed = serve(t, http.MethodGet, "/", httptest.NewRequest(http.MethodGet, "/", nil),
		func(ctx *gin.Context) { granted = IsFullAccess(ctx) })
	if !passed || granted {
		t.Fatalf("without the middleware: granted=%v passed=%v", granted, passed)
	}
}
