import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  GIN_MODES,
  WORKER_LOG_LEVELS,
  normalizeConfig,
} from '@/components/features/Admin/SystemConfig/configNormalizer.js';
import { buildPayload } from '@/components/features/Admin/SystemConfig/configPayloadBuilder.js';
import { sanitizeNumber } from '@/components/features/Admin/SystemConfig/numberInput.js';

test('system config payload covers every backend editable field', () => {
  const dto = readFileSync(new URL('../../internal/dto/setting.go', import.meta.url), 'utf8');
  const fields = [...dto.matchAll(/json:"([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(Object.keys(buildPayload(normalizeConfig({}))).sort(), fields.sort());
});

test('select options cover every value the backend accepts', () => {
  for (const mode of ['debug', 'test', 'release', 'DEBUG', 'TEST', 'RELEASE']) {
    const normalized = normalizeConfig({ gin_mode: mode }).gin.mode;
    assert.ok(GIN_MODES.includes(normalized), `gin mode ${mode} renders as ${normalized}`);
  }

  for (const level of ['debug', 'info', 'warning', 'error', 'DEBUG', 'INFO', 'WARNING', 'ERROR']) {
    const normalized = normalizeConfig({ asynq_log_level: level }).asynq.log.level;
    assert.ok(WORKER_LOG_LEVELS.includes(normalized), `worker log level ${level} renders as ${normalized}`);
  }
});

test('workload settings round-trip false and zero', () => {
  for (const source of [
    {
      k8s_capture_enabled: true,
      k8s_generator_image: 'registry.example/generator:v3',
      k8s_generator_pool_size: 4,
    },
    {
      k8s_capture_enabled: false,
      k8s_generator_image: 'ghcr.io/0rays/cbctf-generator:latest',
      k8s_generator_pool_size: 0,
    },
  ]) {
    const before = structuredClone(source);
    const payload = JSON.parse(JSON.stringify(buildPayload(normalizeConfig(source))));
    for (const [key, value] of Object.entries(source)) assert.equal(payload[key], value, key);
    assert.deepEqual(source, before);
    for (const key of ['database_postgres_pwd', 'valkey_pwd', 'gin_host', 'gin_port']) {
      assert.equal(Object.hasOwn(payload, key), false, `deployment field leaked into update: ${key}`);
    }
  }
});

test('Kubernetes form labels and descriptions exist in both languages', () => {
  const form = readFileSync(
    new URL('../src/components/features/Admin/SystemConfig/sections/K8sConfigSection.jsx', import.meta.url),
    'utf8',
  );
  for (const language of ['en', 'zh-CN']) {
    const messages = JSON.parse(readFileSync(new URL(`../src/i18n/locales/${language}.json`, import.meta.url), 'utf8'));
    const keys = [...form.matchAll(/t\(['"](admin\.system\.[^'"]+)['"]\)/g)].map((match) => match[1]);
    assert.ok(keys.length >= 4, 'expected Kubernetes form translations');
    for (const key of keys) {
      const value = key.split('.').reduce((data, part) => data?.[part], messages);
      assert.equal(typeof value, 'string', `${language}: missing ${key}`);
    }
  }
});

test('GeoCityDB settings round-trip the URL and keep the update time', () => {
  const source = {
    geocity_db: 'data/GeoLite2-City.mmdb',
    geocity_db_url: 'https://cdn.example.com/GeoLite2-City.mmdb.gz',
    geocity_db_updated_at: '2026-01-02T03:04:05Z',
  };
  const normalized = normalizeConfig(source);
  assert.equal(normalized.geocity_db_url, source.geocity_db_url);
  assert.equal(normalized.geocity_db_updated_at, source.geocity_db_updated_at);
  const payload = buildPayload(normalized);
  assert.equal(payload.geocity_db_url, source.geocity_db_url);
  assert.equal(Object.hasOwn(payload, 'geocity_db_updated_at'), false);

  const form = readFileSync(
    new URL('../src/components/features/Admin/SystemConfig/sections/BasicConfigSection.jsx', import.meta.url),
    'utf8',
  );
  const keys = [...form.matchAll(/t\(['"](admin\.system\.[^'"]+)['"]\)/g)].map((match) => match[1]);
  for (const required of ['admin.system.labels.geocityDBUrl', 'admin.system.labels.geocityDBUpdatedAt']) {
    assert.ok(keys.includes(required), `BasicConfigSection should render ${required}`);
  }
  for (const language of ['en', 'zh-CN']) {
    const messages = JSON.parse(readFileSync(new URL(`../src/i18n/locales/${language}.json`, import.meta.url), 'utf8'));
    for (const key of keys) {
      const value = key.split('.').reduce((data, part) => data?.[part], messages);
      assert.equal(typeof value, 'string', `${language}: missing ${key}`);
    }
  }
});

test('numeric form input falls back when blank or invalid', () => {
  assert.equal(sanitizeNumber(''), 0);
  assert.equal(sanitizeNumber(null, 4), 4);
  assert.equal(sanitizeNumber(undefined, 4), 4);
  assert.equal(sanitizeNumber('not-a-number', 7), 7);
  assert.equal(sanitizeNumber('0', 7), 0);
  assert.equal(sanitizeNumber('42', 7), 42);
});

test('FRPS token edits start without a pending clear', () => {
  const normalized = normalizeConfig({
    k8s_frp_frps: [{ host: 'frps.example.com', port: 7000, token: '', clear_token: true, allowed: [] }],
  });
  assert.equal(normalized.k8s.frp.frps[0].clear_token, false);
});
