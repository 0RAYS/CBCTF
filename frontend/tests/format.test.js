import assert from 'node:assert/strict';
import test from 'node:test';
import { formatBytes, formatTimeLeft } from '@/utils/format.js';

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
