package service

import (
	"reflect"
	"strings"
	"testing"

	"gorm.io/gorm"

	"CBCTF/internal/dto"
	"CBCTF/internal/model"
	"CBCTF/internal/utils"
)

func jsonTags(form any) []string {
	value := reflect.TypeOf(form)
	tags := make([]string, 0, value.NumField())
	for i := range value.NumField() {
		tags = append(tags, value.Field(i).Tag.Get("json"))
	}
	return tags
}

// 共有表单里的每个字段都要写进提供方，漏掉某一个时这里会失败。
func TestOauthProvidersWriteEverySharedField(t *testing.T) {
	database := queryFailureDB(t)
	var created []model.Oauth
	if err := database.Callback().Create().Before("gorm:create").Register("test:create", func(tx *gorm.DB) {
		if oauth, ok := tx.Statement.Dest.(*model.Oauth); ok {
			created = append(created, *oauth)
		}
	}); err != nil {
		t.Fatal(err)
	}
	var updates []string
	if err := database.Callback().Update().After("gorm:update").Register("test:update", func(tx *gorm.DB) {
		updates = append(updates, tx.Statement.SQL.String())
	}); err != nil {
		t.Fatal(err)
	}

	createForm := dto.OauthProviderForm{
		AuthURL:          "https://id.example.com/authorize",
		UserInfoURL:      "https://id.example.com/userinfo",
		CallbackURL:      "https://platform.example.com/callback",
		Provider:         "example",
		Uri:              "example",
		IDClaim:          "sub",
		NameClaim:        "name",
		EmailClaim:       "email",
		PictureClaim:     "picture",
		DescriptionClaim: "description",
		GroupsClaim:      "groups",
		AdminGroup:       "admin",
		DefaultGroup:     3,
	}
	if _, ret := CreateCASProvider(database, dto.CreateCASProviderForm{OauthProviderForm: createForm}); !ret.OK {
		t.Fatalf("create CAS provider: %+v", ret)
	}
	if _, ret := CreateOauthProvider(database, dto.CreateOauthProviderForm{
		OauthProviderForm: createForm,
		TokenURL:          "https://id.example.com/token",
		ClientID:          "client",
		ClientSecret:      "secret",
		Scopes:            []string{"openid"},
	}); !ret.OK {
		t.Fatalf("create OAuth2 provider: %+v", ret)
	}
	if len(created) != 2 {
		t.Fatalf("captured %d providers", len(created))
	}
	formValue := reflect.ValueOf(createForm)
	for index, tag := range jsonTags(createForm) {
		want := formValue.Field(index).Interface()
		for _, row := range created {
			if got := utils.GetFieldByJSONTag(row, tag); got != want {
				t.Errorf("%s provider: %s = %v, want %v", row.Protocol, tag, got, want)
			}
		}
	}

	updateForm := dto.OauthProviderUpdate{
		AuthURL:          new("https://id.example.com/authorize"),
		UserInfoURL:      new("https://id.example.com/userinfo"),
		CallbackURL:      new("https://platform.example.com/callback"),
		Provider:         new("example"),
		Uri:              new("example"),
		IDClaim:          new("sub"),
		NameClaim:        new("name"),
		EmailClaim:       new("email"),
		PictureClaim:     new("picture"),
		DescriptionClaim: new("description"),
		GroupsClaim:      new("groups"),
		AdminGroup:       new("admin"),
		DefaultGroup:     new(uint(3)),
		On:               new(true),
		Picture:          new(model.FileURL("https://platform.example.com/logo.png")),
	}
	updates = nil
	if err := database.Callback().Query().After("gorm:query").Register("test:provider", func(tx *gorm.DB) {
		if oauth, ok := tx.Statement.Dest.(*model.Oauth); ok {
			oauth.ID = 1
			tx.RowsAffected = 1
		}
	}); err != nil {
		t.Fatal(err)
	}
	_, _ = UpdateCASProvider(database, model.Oauth{ID: 1}, dto.UpdateCASProviderForm{OauthProviderUpdate: updateForm})
	_, _ = UpdateOauthProvider(database, model.Oauth{ID: 2}, dto.UpdateOauthProviderForm{
		OauthProviderUpdate: updateForm,
		TokenURL:            new("https://id.example.com/token"),
		ClientID:            new("client"),
		ClientSecret:        new("secret"),
		Scopes:              new([]string{"openid"}),
	})
	if len(updates) == 0 {
		t.Fatal("no update statement captured")
	}
	for _, tag := range jsonTags(updateForm) {
		if !strings.Contains(updates[0], `"`+tag+`"=`) {
			t.Errorf("update does not write %s: %s", tag, updates[0])
		}
	}
}
