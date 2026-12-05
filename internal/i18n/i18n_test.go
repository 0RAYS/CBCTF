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

// An unclassified failure message makes a batch treat a database outage as a
// per-object outcome, so every declared key needs an entry and the entries
// cannot go stale.
func TestEveryMessageKeyIsClassified(t *testing.T) {
	keys := declaredKeys()
	if len(dependencyFailures) != len(keys) {
		t.Fatalf("classified %d messages, %d declared", len(dependencyFailures), len(keys))
	}
	for _, key := range keys {
		if _, ok := dependencyFailures[key]; !ok {
			t.Errorf("message %q is not classified", key)
		}
	}
}

// declaredKeys collects every message key the package declares.
func declaredKeys() []string {
	var keys []string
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
		var keys []string
		for _, field := range value.Fields() {
			keys = append(keys, collectKeys(field)...)
		}
		return keys
	default:
		return nil
	}
}
