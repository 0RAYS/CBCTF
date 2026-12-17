package config

import (
	"bytes"
	_ "embed"
	"errors"
	"fmt"
	"strings"
	"sync/atomic"

	"github.com/spf13/viper"

	"CBCTF/internal/log"
	"CBCTF/internal/utils"
)

// DataDir and LogDir are fixed relative to the process working directory.
const (
	DataDir = "data"
	LogDir  = "logs"
)

type FrpsConfig struct {
	Host       string `json:"host" binding:"required,hostname|ip"`
	Token      string `json:"token"`
	ClearToken bool   `json:"clear_token,omitempty"`
	Allowed    []struct {
		From    int32   `json:"from" binding:"required,gte=0,lte=65535"`
		To      int32   `json:"to" binding:"required,gte=0,lte=65535"`
		Exclude []int32 `json:"exclude" binding:"dive,gte=0,lte=65535"`
	} `json:"allowed" binding:"required,dive"`
	Port int32 `json:"port" binding:"required,gte=0,lte=65535"`
}

type Config struct {
	Database struct {
		Postgres struct {
			Host         string `mapstructure:"host" json:"host"`
			Port         uint   `mapstructure:"port" json:"port"`
			User         string `mapstructure:"user" json:"user"`
			Pwd          string `mapstructure:"pwd" json:"pwd"`
			DB           string `mapstructure:"db" json:"db"`
			SSLMode      bool   `mapstructure:"sslmode" json:"sslmode"`
			MaxOpenConns int    `mapstructure:"max_open_conns" json:"max_open_conns"`
			MaxIdleConns int    `mapstructure:"max_idle_conns" json:"max_idle_conns"`
		} `mapstructure:"postgres" json:"postgres"`
		Log struct {
			Level         string `mapstructure:"level" json:"level"`
			SlowThreshold string `mapstructure:"slow_threshold" json:"slow_threshold"`
		} `mapstructure:"log" json:"log"`
	} `mapstructure:"database" json:"database"`
	Valkey struct {
		Host string `mapstructure:"host" json:"host"`
		Port uint   `mapstructure:"port" json:"port"`
		Pwd  string `mapstructure:"pwd" json:"pwd"`
	} `mapstructure:"valkey" json:"valkey"`
	PublicURL string `mapstructure:"public_url" json:"public_url"`
	Gin       struct {
		Mode   string `mapstructure:"mode" json:"mode"`
		Host   string `mapstructure:"host" json:"host"`
		Port   uint   `mapstructure:"port" json:"port"`
		Upload struct {
			PictureMiB   int `mapstructure:"picture_mib" json:"picture_mib"`
			ChallengeMiB int `mapstructure:"challenge_mib" json:"challenge_mib"`
			WriteupMiB   int `mapstructure:"writeup_mib" json:"writeup_mib"`
		} `mapstructure:"upload" json:"upload"`
		TrustedProxies []string `mapstructure:"trusted_proxies" json:"trusted_proxies"`
		AllowedOrigins []string `mapstructure:"allowed_origins" json:"allowed_origins"`
		AccessLog      struct {
			ExcludePaths []string `mapstructure:"exclude_paths" json:"exclude_paths"`
		} `mapstructure:"access_log" json:"access_log"`
		JWT struct {
			// Secret 由 settings 表提供。
			Secret string `mapstructure:"-" json:"secret"`
		} `mapstructure:"jwt" json:"jwt"`
		PProf struct {
			AllowIPs []string `mapstructure:"allow_ips" json:"allow_ips"`
		} `mapstructure:"pprof" json:"pprof"`
		Metrics struct {
			AllowIPs []string `mapstructure:"allow_ips" json:"allow_ips"`
		} `mapstructure:"metrics" json:"metrics"`
	} `mapstructure:"gin" json:"gin"`
	K8S struct {
		Namespace       string `mapstructure:"namespace" json:"namespace"`
		ImagePullSecret string `mapstructure:"image_pull_secret" json:"image_pull_secret"`
		Capture         struct {
			Image   string `mapstructure:"image" json:"image"`
			Enabled bool   `mapstructure:"enabled" json:"enabled"`
		} `mapstructure:"capture" json:"capture"`
		Generator struct {
			Image    string `mapstructure:"image" json:"image"`
			PoolSize int    `mapstructure:"pool_size" json:"pool_size"`
		} `mapstructure:"generator" json:"generator"`
		Victim struct {
			Timeout struct {
				Pod int `mapstructure:"pod" json:"pod"`
				VPC int `mapstructure:"vpc" json:"vpc"`
			} `mapstructure:"timeout" json:"timeout"`
		} `mapstructure:"victim" json:"victim"`
		Frp struct {
			Enabled    bool         `mapstructure:"enabled" json:"enabled"`
			FrpcImage  string       `mapstructure:"frpc_image" json:"frpc_image"`
			NginxImage string       `mapstructure:"nginx_image" json:"nginx_image"`
			Frps       []FrpsConfig `mapstructure:"frps" json:"frps"`
		} `mapstructure:"frp" json:"frp"`
	} `mapstructure:"k8s" json:"k8s"`
	Cheat struct {
		IP struct {
			Exclude []string `mapstructure:"exclude" json:"exclude"`
		} `mapstructure:"ip" json:"ip"`
	} `mapstructure:"cheat" json:"cheat"`
	Webhook struct {
		AllowedTargets []string `mapstructure:"allowed_targets" json:"allowed_targets"`
	} `mapstructure:"webhook" json:"webhook"`
	Asynq struct {
		Log struct {
			Level string `mapstructure:"level" json:"level"`
		} `mapstructure:"log" json:"log"`
		Concurrency struct {
			Victim     int `mapstructure:"victim" json:"victim"`
			Traffic    int `mapstructure:"traffic" json:"traffic"`
			Generator  int `mapstructure:"generator" json:"generator"`
			Attachment int `mapstructure:"attachment" json:"attachment"`
			Email      int `mapstructure:"email" json:"email"`
			Webhook    int `mapstructure:"webhook" json:"webhook"`
			Image      int `mapstructure:"image" json:"image"`
		} `mapstructure:"concurrency" json:"concurrency"`
	} `mapstructure:"asynq" json:"asynq"`
	GeoCityDB struct {
		URL string `mapstructure:"url" json:"url"`
	} `mapstructure:"geocity_db" json:"geocity_db"`
	Registration struct {
		Enabled      bool `mapstructure:"enabled" json:"enabled"`
		DefaultGroup uint `mapstructure:"default_group" json:"default_group"`
	} `mapstructure:"registration" json:"registration"`
}

var env atomic.Pointer[Config]

func init() {
	env.Store(&Config{})
}

// Get returns the active configuration snapshot; callers must treat it as read-only.
func Get() *Config {
	return env.Load()
}

// Set atomically publishes a new configuration snapshot.
func Set(cfg *Config) {
	env.Store(cfg)
}

//go:embed default.yaml
var defaultConf []byte

func Init(path string) {
	cfg, err := load(path)
	if err != nil {
		log.Logger.Fatalf("Failed to load config: %s", err)
	}
	tidy(cfg)
	Set(cfg)
}

// load 读取内置默认值，再合并 path 指向的配置文件；path 为空时只用默认值。
func load(path string) (*Config, error) {
	v := viper.New()
	v.SetConfigType("yaml")
	if err := v.ReadConfig(bytes.NewReader(defaultConf)); err != nil {
		return nil, fmt.Errorf("read default config: %w", err)
	}
	if path != "" {
		v.SetConfigFile(path)
		var notFound viper.ConfigFileNotFoundError
		if err := v.MergeInConfig(); err != nil && !errors.As(err, &notFound) {
			return nil, fmt.Errorf("read config %s: %w", path, err)
		}
	}
	cfg := &Config{}
	if err := v.Unmarshal(cfg); err != nil {
		return nil, fmt.Errorf("unmarshal config: %w", err)
	}
	return cfg, nil
}

func tidy(cfg *Config) {
	cfg.PublicURL = strings.TrimSuffix(cfg.PublicURL, "/")
	if cfg.Gin.JWT.Secret == "" {
		cfg.Gin.JWT.Secret = utils.UUID()
	}
}
