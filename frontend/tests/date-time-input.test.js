import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatToDateTimeLocal,
  getCalendarGrid,
  monthNames,
  parseDateTimeString,
  weekdayHeaders,
} from '@/components/common/DateTimeInput.utils.js';

test('calendar names follow the runtime locale', () => {
  const englishMonths = monthNames('en');
  assert.equal(englishMonths.length, 12);
  assert.equal(englishMonths[0], 'January');
  assert.equal(englishMonths[11], 'December');

  const chineseMonths = monthNames('zh-CN');
  assert.equal(chineseMonths.length, 12);
  assert.notEqual(chineseMonths[0], englishMonths[0]);

  const headers = weekdayHeaders('en');
  assert.equal(headers.length, 7);
  assert.equal(headers[0], 'Mon');
  assert.equal(headers[6], 'Sun');
  assert.notEqual(weekdayHeaders('zh-CN')[0], headers[0]);
});

test('the calendar grid starts on Monday and covers six weeks', () => {
  const grid = getCalendarGrid(2026, 0);
  assert.equal(grid.length, 42);
  assert.equal(grid[0].isCurrentMonth, false);
  const firstCurrent = grid.findIndex((cell) => cell.isCurrentMonth);
  assert.equal(grid[firstCurrent].day, 1);
  assert.equal(grid[firstCurrent].month, 0);
});

test('date time strings round trip through the input value format', () => {
  const parsed = parseDateTimeString('2026-01-02 03:04');
  assert.equal(formatToDateTimeLocal(parsed), '2026-01-02T03:04');
  assert.equal(parseDateTimeString('not-a-date'), null);
  assert.equal(parseDateTimeString('2026-02-30 10:00'), null);
});
