import { test } from 'node:test';
import assert from 'node:assert/strict';
import { weekSummary, monthSummary } from '../src/stats.js';

const H = 3_600_000;
const at = (d, h) => new Date(2026, 11, d, h).getTime();
const state = (days) => ({ version: 1, settings: { defaultGoalMinutes: 480 }, days });
const closed = (d, h1, h2) => ({ start: at(d, h1), end: at(d, h2) });

test('week with Mon 8h and Tue 6h', () => {
  const s = state({
    '2026-12-14': { goalMinutes: 480, sessions: [closed(14, 9, 17)], manualTotalMinutes: null },
    '2026-12-15': { goalMinutes: 480, sessions: [], manualTotalMinutes: 360 },
  });
  const w = weekSummary(s, '2026-12-17', at(20, 12));
  assert.equal(w.days.length, 7);
  assert.equal(w.days[0].key, '2026-12-14');
  assert.equal(w.days[6].key, '2026-12-20');
  assert.equal(w.totalMs, 14 * H);
  assert.equal(w.avgMsPerWorkedDay, 7 * H);
  assert.equal(w.daysWithData, 2);
  assert.equal(w.daysGoalMet, 1);
  assert.equal(w.balanceMs, -2 * H);
  assert.equal(w.days[0].metGoal, true);
  assert.equal(w.days[2].hasData, false);
  assert.equal(w.days[2].goalMs, 8 * H);
});

test('running session counts up to now', () => {
  const s = state({ '2026-12-18': { goalMinutes: 480, sessions: [{ start: at(18, 9), end: null }], manualTotalMinutes: null } });
  assert.equal(weekSummary(s, '2026-12-18', at(18, 11)).totalMs, 2 * H);
});

test('December 2026 month has 31 entries', () => {
  assert.equal(monthSummary(state({}), 2026, 12, at(18, 12)).days.length, 31);
});

test('empty period is all zeros, no NaN', () => {
  const m = monthSummary(state({}), 2026, 12, at(18, 12));
  assert.deepEqual([m.totalMs, m.avgMsPerWorkedDay, m.daysWithData, m.daysGoalMet, m.balanceMs], [0, 0, 0, 0, 0]);
});

test('a record with zero worked time is not data', () => {
  const s = state({ '2026-12-18': { goalMinutes: 300, sessions: [], manualTotalMinutes: null } });
  const m = monthSummary(s, 2026, 12, at(18, 12));
  assert.equal(m.daysWithData, 0);
  assert.equal(m.days[17].goalMs, 300 * 60000);
});
