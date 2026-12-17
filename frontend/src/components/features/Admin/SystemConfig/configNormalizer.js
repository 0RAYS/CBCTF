/** Normalizes the flat backend settings into the nested shape the form edits. */

export const GIN_MODES = ['debug', 'test', 'release'];
export const WORKER_LOG_LEVELS = ['DEBUG', 'INFO', 'WARNING', 'ERROR'];

const fallback = (value, defaultValue) => (value !== undefined && value !== null ? value : defaultValue);

// The backend stores log levels in lower case, the selects expect upper case.
const upperLevel = (value) => (typeof value === 'string' ? value.toUpperCase() : value);

// The backend accepts the Gin mode in either case, the select lists the lower case options.
const lowerMode = (value) => (typeof value === 'string' ? value.toLowerCase() : value);

export function normalizeConfig(source) {
  if (!source) {
    return null;
  }
  return {
    public_url: fallback(source?.public_url, ''),
    asynq: {
      log: {
        level: upperLevel(fallback(source?.asynq_log_level, '')),
      },
      concurrency: {
        victim: fallback(source?.asynq_victim_concurrency, 0),
        traffic: fallback(source?.asynq_traffic_concurrency, 0),
        generator: fallback(source?.asynq_generator_concurrency, 0),
        attachment: fallback(source?.asynq_attachment_concurrency, 0),
        email: fallback(source?.asynq_email_concurrency, 0),
        webhook: fallback(source?.asynq_webhook_concurrency, 0),
        image: fallback(source?.asynq_image_concurrency, 0),
      },
    },
    gin: {
      host: fallback(source?.gin_host, ''),
      mode: lowerMode(fallback(source?.gin_mode, '')),
      port: fallback(source?.gin_port, 0),
      upload: {
        picture_mib: fallback(source?.gin_upload_picture_mib, 0),
        challenge_mib: fallback(source?.gin_upload_challenge_mib, 0),
        writeup_mib: fallback(source?.gin_upload_writeup_mib, 0),
      },
      trusted_proxies: fallback(source?.gin_trusted_proxies, []),
      access_log: {
        exclude_paths: fallback(source?.gin_access_log_exclude_paths, []),
      },
      allowed_origins: fallback(source?.gin_allowed_origins, []),
      jwt: {
        secret: fallback(source?.gin_jwt_secret, ''),
      },
      metrics: {
        allow_ips: fallback(source?.gin_metrics_allow_ips, []),
      },
      pprof: {
        allow_ips: fallback(source?.gin_pprof_allow_ips, []),
      },
    },
    database: {
      log: {
        level: fallback(source?.database_log_level, ''),
        slow_threshold: fallback(source?.database_slow_threshold, ''),
      },
      postgres: {
        host: fallback(source?.database_postgres_host, ''),
        port: fallback(source?.database_postgres_port, 0),
        db: fallback(source?.database_postgres_db, ''),
        user: fallback(source?.database_postgres_user, ''),
        pwd: fallback(source?.database_postgres_pwd, ''),
        sslmode: fallback(source?.database_postgres_sslmode, false),
        max_open_conns: fallback(source?.database_postgres_max_open_conns, 0),
        max_idle_conns: fallback(source?.database_postgres_max_idle_conns, 0),
      },
    },
    valkey: {
      host: fallback(source?.valkey_host, ''),
      port: fallback(source?.valkey_port, 0),
      pwd: fallback(source?.valkey_pwd, ''),
    },
    k8s: {
      namespace: fallback(source?.k8s_namespace, ''),
      capture: {
        image: fallback(source?.k8s_capture_image, ''),
        enabled: source.k8s_capture_enabled,
      },
      generator: {
        image: fallback(source?.k8s_generator_image, ''),
        pool_size: source.k8s_generator_pool_size,
      },
      victim: {
        timeout: {
          pod: fallback(source?.k8s_victim_timeout_pod, 0),
          vpc: fallback(source?.k8s_victim_timeout_vpc, 0),
        },
      },
      frp: {
        frpc_image: fallback(source?.k8s_frp_frpc_image, ''),
        nginx_image: fallback(source?.k8s_frp_nginx_image, ''),
        enabled: fallback(source?.k8s_frp_enabled, false),
        frps: fallback(source?.k8s_frp_frps, []).map((server) => ({ ...server, clear_token: false })),
      },
    },
    cheat: {
      ip_exclude: fallback(source?.cheat_ip_exclude, []),
    },
    webhook: {
      allowed_targets: fallback(source?.webhook_allowed_targets, []),
    },
    registration: {
      enabled: fallback(source?.registration_enabled, true),
      default_group: fallback(source?.registration_default_group, 0),
    },
    geocity_db: fallback(source?.geocity_db, ''),
    geocity_db_url: fallback(source?.geocity_db_url, ''),
    geocity_db_updated_at: fallback(source?.geocity_db_updated_at, ''),
  };
}
