package dto

import (
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"

	"CBCTF/internal/log"
)

const oauthJSON = `{"auth_url":"https://id.example.com/authorize","user_info_url":"https://id.example.com/userinfo","callback_url":"https://platform.example.com/callback","provider":"example","uri":"example","id_claim":"sub","name_claim":"name","email_claim":"email","default_group":3,"on":true}`

var oauthValues = url.Values{
	"auth_url":      {"https://id.example.com/authorize"},
	"user_info_url": {"https://id.example.com/userinfo"},
	"callback_url":  {"https://platform.example.com/callback"},
	"provider":      {"example"},
	"uri":           {"example"},
	"id_claim":      {"sub"},
	"name_claim":    {"name"},
	"email_claim":   {"email"},
	"default_group": {"3"},
	"on":            {"true"},
}

func bindBody(t *testing.T, contentType, body string, form any) bool {
	t.Helper()
	ctx, _ := gin.CreateTestContext(httptest.NewRecorder())
	ctx.Request = httptest.NewRequest(http.MethodPost, "/admin/oauth", strings.NewReader(body))
	ctx.Request.Header.Set("Content-Type", contentType)
	switch target := form.(type) {
	case *CreateCASProviderForm:
		return Bind(ctx, target).OK
	case *UpdateCASProviderForm:
		return Bind(ctx, target).OK
	}
	t.Fatalf("unsupported form %T", form)
	return false
}

// 内嵌的共有字段在 JSON 与表单两种请求体下都要绑定并校验。
func TestOauthProviderFormsBindEmbeddedFields(t *testing.T) {
	log.Init()
	gin.SetMode(gin.TestMode)
	bodies := map[string]struct {
		contentType string
		body        string
	}{
		"json": {"application/json", oauthJSON},
		"form": {"application/x-www-form-urlencoded", oauthValues.Encode()},
	}
	for name, body := range bodies {
		t.Run(name, func(t *testing.T) {
			var create CreateCASProviderForm
			if !bindBody(t, body.contentType, body.body, &create) {
				t.Fatal("create form rejected")
			}
			if create.Provider != "example" || create.IDClaim != "sub" || create.DefaultGroup != 3 {
				t.Fatalf("embedded fields not bound: %+v", create)
			}
			var update UpdateCASProviderForm
			if !bindBody(t, body.contentType, body.body, &update) {
				t.Fatal("update form rejected")
			}
			if update.On == nil || !*update.On || update.EmailClaim == nil || *update.EmailClaim != "email" {
				t.Fatalf("embedded fields not bound: %+v", update)
			}
		})
	}
}

func TestOauthProviderFormRequiresEmbeddedFields(t *testing.T) {
	log.Init()
	gin.SetMode(gin.TestMode)
	var create CreateCASProviderForm
	if bindBody(t, "application/json", `{"auth_url":"https://id.example.com/authorize"}`, &create) {
		t.Fatal("create form accepted without the required fields")
	}
}
