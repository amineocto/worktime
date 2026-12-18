// Pure time model. Timestamps are epoch milliseconds; goals and typed totals are minutes.
// Worked time is always derived from stored timestamps, never from a ticking counter.

const MIN = 60_000;
const pad = (n) => String(n).padStart(2, '0');

const fromKey = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
};

const toKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const dateKey = (ts) => toKey(new Date(ts));

export const sessionMs = (session, now) => Math.max(0, (session.end ?? now) - session.start);

export const dayWorkedMs = (day, now) =>
  day.manualTotalMinutes != null
    ? day.manualTotalMinutes * MIN
    : day.sessions.reduce((sum, s) => sum + sessionMs(s, now), 0);

export const remainingMs = (day, now) => day.goalMinutes * MIN - dayWorkedMs(day, now);

export const isRunning = (day) => day.sessions.some((s) => s.end == null);

export const finishTime = (day, now) => {
  const left = remainingMs(day, now);
  return isRunning(day) && left > 0 ? now + left : null;
};

const MAX_MINUTES = 24 * 60;

export const parseDuration = (text) => {
  const s = String(text ?? '').trim().toLowerCase().replace(',', '.');
  let minutes = null;
  let m;
  if ((m = s.match(/^(\d+(?:\.\d+)?)$/))) minutes = Number(m[1]) * 60;
  else if ((m = s.match(/^(\d+):(\d{1,2})$/))) minutes = Number(m[2]) < 60 ? Number(m[1]) * 60 + Number(m[2]) : null;
  else if ((m = s.match(/^(\d+)\s*h(?:\s*(\d{1,2})\s*m?)?$/))) {
    const mm = Number(m[2] ?? 0);
    minutes = mm < 60 ? Number(m[1]) * 60 + mm : null;
  } else if ((m = s.match(/^(\d+)\s*m(?:in)?$/))) minutes = Number(m[1]);
  if (minutes == null || !Number.isFinite(minutes) || minutes < 0 || minutes > MAX_MINUTES) return null;
  return Math.round(minutes);
};

export const formatDuration = (ms) => {
  const total = Math.floor(Math.abs(ms) / MIN);
  const sign = ms < 0 && total > 0 ? '-' : '';
  return `${sign}${Math.floor(total / 60)}h ${pad(total % 60)}m`;
};

export const formatClock = (ts) => {
  const d = new Date(ts);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export const addDays = (key, n) => {
  const d = fromKey(key);
  d.setDate(d.getDate() + n);
  return toKey(d);
};

export const startOfWeek = (key) => {
  const dow = (fromKey(key).getDay() + 6) % 7; // Monday = 0
  return addDays(key, -dow);
};

export const daysInMonth = (year, month1to12) => {
  const count = new Date(year, month1to12, 0).getDate();
  return Array.from({ length: count }, (_, i) => `${year}-${pad(month1to12)}-${pad(i + 1)}`);
};

export const keyToDate = fromKey;

// An end time typed earlier than the start: only an evening start with an
// early-morning end means "ended after midnight". Anything else is a typo (null).
export const resolveEnd = (start, end) => {
  if (end >= start) return end;
  const s = new Date(start);
  const e = new Date(end);
  if (s.getHours() < 18 || e.getHours() >= 8) return null;
  e.setDate(e.getDate() + 1); // calendar day, safe across DST nights
  return e.getTime();
};

export const formatDurationSeconds = (ms) => {
  const total = Math.floor(Math.max(0, ms) / 1000);
  return `${Math.floor(total / 3600)}h ${pad(Math.floor(total / 60) % 60)}m ${pad(total % 60)}s`;
};
