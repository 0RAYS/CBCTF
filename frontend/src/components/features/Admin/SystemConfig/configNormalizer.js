/** Normalizes the flat backend settings into the nested shape the form edits. */

const fallback = (value, defaultValue) => (value !== undefined && value !== null ? value : defaultValue);

// The backend stores log levels in lower case, the selects expect upper case.
const upperLevel = (value) => (typeof value === 'string' ? value.toUpperCase() : value);

export function normalizeConfig(source) {
  if (!source) {
    return null;
  }
  return {
    host: fallback(source?.host, ''),
    path: fallback(source?.path, ''),
    asyncq: {
      log: {
        level: upperLevel(fallback(source?.asyncq_log_level, '')),
      },
      queues: {
        victim: fallback(source?.asyncq_victim_concurrency, 0),
        traffic: fallback(source?.asyncq_traffic_concurrency, 0),
        generator: fallback(source?.asyncq_generator_concurrency, 0),
        attachment: fallback(source?.asyncq_attachment_concurrency, 0),
        email: fallback(source?.asyncq_email_concurrency, 0),
        webhook: fallback(source?.asyncq_webhook_concurrency, 0),
        image: fallback(source?.asyncq_image_concurrency, 0),
      },
    },
    gin: {
      host: fallback(source?.gin_host, ''),
      mode: fallback(source?.gin_mode, ''),
      port: fallback(source?.gin_port, 0),
      upload: {
        picture: fallback(source?.gin_upload_picture, 0),
        challenge: fallback(source?.gin_upload_challenge, 0),
        writeup: fallback(source?.gin_upload_writeup, 0),
      },
      ratelimit: {
        global: fallback(source?.gin_ratelimit_global, 0),
        whitelist: fallback(source?.gin_ratelimit_whitelist, []),
      },
      proxies: fallback(source?.gin_proxies, []),
      log: {
        whitelist: fallback(source?.gin_log_whitelist, []),
      },
      origins: fallback(source?.gin_origins, []),
      jwt: {
        secret: fallback(source?.gin_jwt_secret, ''),
      },
      metrics: {
        whitelist: fallback(source?.gin_metrics_whitelist, []),
      },
      pprof: {
        whitelist: fallback(source?.gin_pprof_whitelist, []),
      },
    },
    gorm: {
      log: {
        level: fallback(source?.gorm_log_level, ''),
        slow_threshold: fallback(source?.gorm_slow_threshold, ''),
      },
      postgres: {
        host: fallback(source?.gorm_postgres_host, ''),
        port: fallback(source?.gorm_postgres_port, 0),
        db: fallback(source?.gorm_postgres_db, ''),
        user: fallback(source?.gorm_postgres_user, ''),
        pwd: fallback(source?.gorm_postgres_pwd, ''),
        sslmode: fallback(source?.gorm_postgres_sslmode, false),
        mxopen: fallback(source?.gorm_postgres_mxopen, 0),
        mxidle: fallback(source?.gorm_postgres_mxidle, 0),
      },
    },
    redis: {
      host: fallback(source?.redis_host, ''),
      port: fallback(source?.redis_port, 0),
      pwd: fallback(source?.redis_pwd, ''),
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
        frpc: fallback(source?.k8s_frp_frpc, ''),
        nginx: fallback(source?.k8s_frp_nginx, ''),
        on: fallback(source?.k8s_frp_on, false),
        frps: fallback(source?.k8s_frp_frps, []),
      },
    },
    cheat: {
      ip_whitelist: fallback(source?.cheat_ip_whitelist, []),
    },
    webhook: {
      whitelist: fallback(source?.webhook_whitelist, []),
    },
    registration: {
      enabled: fallback(source?.registration_enabled, true),
      default_group: fallback(source?.registration_default_group, 0),
    },
    geocity_db: fallback(source?.geocity_db, ''),
  };
}
