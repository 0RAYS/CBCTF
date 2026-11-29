package i18n

import (
	"reflect"
	"strconv"
	"testing"

	"github.com/nicksnyder/go-i18n/v2/i18n"
)

// Every declared message key must exist in both locales and in the code
// locale, which maps a key to the HTTP status the API answers with.
func TestEveryMessageKeyIsDeclaredInEveryLocale(t *testing.T) {
	Init()
	keys := declaredKeys()
	if len(keys) == 0 {
		t.Fatal("no message keys found")
	}
	for _, key := range keys {
		for _, locale := range []string{"en", "zh-CN"} {
			message, err := i18n.NewLocalizer(Bundle, locale).Localize(&i18n.LocalizeConfig{MessageID: key})
			if err != nil {
				t.Fatalf("message %q missing in %s: %v", key, locale, err)
			}
			if message == key {
				t.Fatalf("message %q missing in %s", key, locale)
			}
		}
		code, err := i18n.NewLocalizer(Bundle, "und").Localize(&i18n.LocalizeConfig{MessageID: key})
		if err != nil {
			t.Fatalf("message %q missing in the code locale: %v", key, err)
		}
		if _, err := strconv.Atoi(code); err != nil {
			t.Fatalf("message %q has no status code: %q", key, code)
		}
	}
}

// declaredKeys collects every message key the package declares.
func declaredKeys() []string {
	keys := []string{}
	for _, value := range []any{Common, K8S, Model, DB, Redis, Response, Task, Cron} {
		keys = append(keys, collectKeys(reflect.ValueOf(value))...)
	}
	return keys
}

func collectKeys(value reflect.Value) []string {
	switch value.Kind() {
	case reflect.String:
		if value.String() == "" {
			return nil
		}
		return []string{value.String()}
	case reflect.Struct:
		keys := []string{}
		for i := 0; i < value.NumField(); i++ {
			keys = append(keys, collectKeys(value.Field(i))...)
		}
		return keys
	}
	return nil
}
