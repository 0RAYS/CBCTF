package config

import (
	"os"
	"path/filepath"
	"testing"
)

func concurrencyOf(cfg *Config) map[string]int {
	return map[string]int{
		"victim":     cfg.Asynq.Concurrency.Victim,
		"traffic":    cfg.Asynq.Concurrency.Traffic,
		"generator":  cfg.Asynq.Concurrency.Generator,
		"attachment": cfg.Asynq.Concurrency.Attachment,
		"email":      cfg.Asynq.Concurrency.Email,
		"webhook":    cfg.Asynq.Concurrency.Webhook,
		"image":      cfg.Asynq.Concurrency.Image,
	}
}

func TestDefaultConfigStartsEveryQueue(t *testing.T) {
	cfg, err := load("")
	if err != nil {
		t.Fatal(err)
	}
	for queue, concurrency := range concurrencyOf(cfg) {
		if concurrency <= 0 {
			t.Errorf("asynq.concurrency.%s = %d, want a positive default", queue, concurrency)
		}
	}
}

func TestConfigFileOverridesQueueConcurrency(t *testing.T) {
	path := filepath.Join(t.TempDir(), "config.yaml")
	if err := os.WriteFile(path, []byte("asynq:\n  concurrency:\n    victim: 11\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	cfg, err := load(path)
	if err != nil {
		t.Fatal(err)
	}
	if cfg.Asynq.Concurrency.Victim != 11 {
		t.Errorf("asynq.concurrency.victim = %d, want 11", cfg.Asynq.Concurrency.Victim)
	}
	if cfg.Asynq.Concurrency.Email <= 0 {
		t.Errorf("asynq.concurrency.email = %d, want the default of the other queues", cfg.Asynq.Concurrency.Email)
	}
}

func TestDefaultGeoCityDBURL(t *testing.T) {
	cfg, err := load("")
	if err != nil {
		t.Fatal(err)
	}
	const want = "https://cdn.jsdelivr.net/npm/geolite2-city/GeoLite2-City.mmdb.gz"
	if cfg.GeoCityDB.URL != want {
		t.Errorf("geocity_db.url = %q, want %q", cfg.GeoCityDB.URL, want)
	}
}
