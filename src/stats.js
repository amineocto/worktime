// Week and month aggregates. Days without worked time are "no data", not missed goals.
import { dayWorkedMs, startOfWeek, addDays, daysInMonth } from './time.js';

const MIN = 60_000;

const summarize = (state, keys, now) => {
  const days = keys.map((key) => {
    const rec = state.days[key];
    const goalMs = (rec ? rec.goalMinutes : state.settings.defaultGoalMinutes) * MIN;
    const workedMs = rec ? dayWorkedMs(rec, now) : 0;
    const hasData = workedMs > 0;
    return { key, workedMs, goalMs, hasData, metGoal: hasData && workedMs >= goalMs };
  });
  const withData = days.filter((d) => d.hasData);
  const totalMs = withData.reduce((s, d) => s + d.workedMs, 0);
  return {
    days,
    totalMs,
    avgMsPerWorkedDay: withData.length ? Math.round(totalMs / withData.length) : 0,
    daysWithData: withData.length,
    daysGoalMet: withData.filter((d) => d.metGoal).length,
    balanceMs: withData.reduce((s, d) => s + d.workedMs - d.goalMs, 0),
  };
};

export const weekSummary = (state, anyKeyInWeek, now) => {
  const monday = startOfWeek(anyKeyInWeek);
  return summarize(state, Array.from({ length: 7 }, (_, i) => addDays(monday, i)), now);
};

export const monthSummary = (state, year, month1to12, now) =>
  summarize(state, daysInMonth(year, month1to12), now);
