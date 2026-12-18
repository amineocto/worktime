import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  dateKey, sessionMs, dayWorkedMs, remainingMs, finishTime,
  parseDuration, formatDuration, formatClock, startOfWeek, addDays, daysInMonth,
} from '../src/time.js';

const day = (o) => ({ goalMinutes: 480, sessions: [], manualTotalMinutes: null, ...o });

test('dateKey uses local date', () => assert.equal(dateKey(new Date(2026, 11, 18, 23, 59).getTime()), '2026-12-18'));
test('open session counts up to now', () => assert.equal(sessionMs({ start: 0, end: null }, 90_000), 90_000));
test('closed session ignores now', () => assert.equal(sessionMs({ start: 1000, end: 5000 }, 99_999), 4000));
test('day worked sums sessions', () => assert.equal(dayWorkedMs(day({ sessions: [{ start: 0, end: 60000 }, { start: 100000, end: null }] }), 160000), 120000));
test('manual total wins over sessions', () => assert.equal(dayWorkedMs(day({ sessions: [{ start: 0, end: 60000 }], manualTotalMinutes: 450 }), 0), 450 * 60000));
test('remaining can go negative', () => assert.equal(remainingMs(day({ goalMinutes: 1, sessions: [{ start: 0, end: 120000 }] }), 0), -60000));
test('finishTime null when paused', () => assert.equal(finishTime(day({ sessions: [{ start: 0, end: 1 }] }), 10), null));
test('finishTime = now + remaining while running', () => assert.equal(finishTime(day({ goalMinutes: 1, sessions: [{ start: 0, end: null }] }), 20000), 60000));
test('finishTime null once goal reached', () => assert.equal(finishTime(day({ goalMinutes: 1, sessions: [{ start: 0, end: null }] }), 70000), null));
test('parseDuration accepts formats', () => {
  for (const s of ['7.5', '7:30', '7h30', '7h 30m', '450m', '7,5', ' 7H30M ']) assert.equal(parseDuration(s), 450, s);
  assert.equal(parseDuration('8'), 480);
  assert.equal(parseDuration('8h'), 480);
  assert.equal(parseDuration('0'), 0);
});
test('parseDuration rejects garbage', () => {
  for (const s of ['abc', '-1', '25h', '', '7:75', '7h 75m', '1500m', '7..5']) assert.equal(parseDuration(s), null, s);
});
test('formatDuration', () => {
  assert.equal(formatDuration(312 * 60000), '5h 12m');
  assert.equal(formatDuration(-35 * 60000), '-0h 35m');
  assert.equal(formatDuration(0), '0h 00m');
  assert.equal(formatDuration(59_999), '0h 00m');
});
test('formatClock pads', () => assert.equal(formatClock(new Date(2026, 0, 1, 7, 5).getTime()), '07:05'));
test('startOfWeek is Monday', () => {
  assert.equal(startOfWeek('2026-12-20'), '2026-12-14');
  assert.equal(startOfWeek('2026-12-14'), '2026-12-14');
});
test('addDays crosses month and year', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
});
test('daysInMonth', () => {
  assert.equal(daysInMonth(2028, 2).length, 29);
  assert.equal(daysInMonth(2026, 12)[0], '2026-12-01');
  assert.equal(daysInMonth(2026, 12).at(-1), '2026-12-31');
});
import { resolveEnd } from '../src/time.js';
test('resolveEnd keeps a normal same-day end', () => {
  assert.equal(resolveEnd(new Date(2026, 11, 10, 9).getTime(), new Date(2026, 11, 10, 17).getTime()), new Date(2026, 11, 10, 17).getTime());
});
test('resolveEnd rolls an evening start with an early-morning end to the next day', () => {
  assert.equal(resolveEnd(new Date(2026, 11, 10, 22).getTime(), new Date(2026, 11, 10, 1, 30).getTime()), new Date(2026, 11, 11, 1, 30).getTime());
});
test('resolveEnd rejects a daytime typo with end before start', () => {
  assert.equal(resolveEnd(new Date(2026, 11, 10, 14).getTime(), new Date(2026, 11, 10, 13).getTime()), null);
});
test('resolveEnd rolls over by calendar day across a DST night', () => {
  // Europe DST ends 25 Oct 2026; the rollover must land on 26 Oct 02:00 local, not 01:00.
  assert.equal(new Date(resolveEnd(new Date(2026, 9, 25, 23).getTime(), new Date(2026, 9, 25, 2).getTime())).getHours(), 2);
});
import { formatDurationSeconds } from '../src/time.js';
test('formatDurationSeconds shows h, m and s', () => {
  assert.equal(formatDurationSeconds((3600 + 2 * 60 + 5) * 1000 + 999), '1h 02m 05s');
  assert.equal(formatDurationSeconds(0), '0h 00m 00s');
});
