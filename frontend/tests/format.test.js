import assert from 'node:assert/strict';
import test from 'node:test';
import { formatBytes, formatDateTime, formatDurationHMS, formatTimeLeft } from '@/utils/format.js';

test('byte formatting keeps the unit and the requested precision', () => {
  for (const [input, expected] of [
    [undefined, '0 B'],
    [0, '0 B'],
    [1023, '1023 B'],
    [1024, '1.00 KB'],
    [1536, '1.50 KB'],
    [1024 ** 2, '1.00 MB'],
    [1024 ** 3, '1.00 GB'],
    [1024 ** 4, '1.00 TB'],
    [1024 ** 5, '1024.00 TB'],
  ])
    assert.equal(formatBytes(input), expected);
  assert.equal(formatBytes(1536, 1), '1.5 KB');
});

test('the remaining time is written as HH:MM:SS', () => {
  assert.equal(formatTimeLeft(0), '00:00:00');
  assert.equal(formatTimeLeft(3661.9), '01:01:01');
  assert.equal(formatTimeLeft(360000), '100:00:00');
});

test('date and duration formatters keep empty values and locale output stable', () => {
  assert.equal(formatDateTime(null, 'en-US'), '-');
  assert.equal(formatDateTime('not-a-date', 'en-US'), '-');
  assert.match(formatDateTime('2026-01-02T03:04:05Z', 'en-US', { timeZone: 'UTC', hour: '2-digit', minute: '2-digit', hour12: false }), /03:04/);
  assert.equal(formatDurationHMS(0), '0h 0m 0s');
  assert.equal(formatDurationHMS(3661.9), '1h 1m 1s');
});
