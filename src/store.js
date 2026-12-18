// App state, persisted as one JSON blob in localStorage.
import { dateKey } from './time.js';
import { DEFAULT_MESSAGES } from './messages.js';

export const STORAGE_KEY = 'worktime.v1';

export const defaultSettings = () => ({
  defaultGoalMinutes: 480,
  alarmEnabled: false,
  messageMode: 'random',
  fixedMessageId: null,
  messages: structuredClone(DEFAULT_MESSAGES),
});

const emptyState = () => ({ version: 1, settings: defaultSettings(), days: {} });

const isDay = (d) =>
  d && typeof d === 'object' &&
  Number.isFinite(d.goalMinutes) &&
  Array.isArray(d.sessions) &&
  d.sessions.every((s) => s && Number.isFinite(s.start) && (s.end === null || Number.isFinite(s.end))) &&
  (d.manualTotalMinutes == null || Number.isFinite(d.manualTotalMinutes));

const isState = (x) =>
  x && typeof x === 'object' && x.version === 1 &&
  x.settings && typeof x.settings === 'object' &&
  x.days && typeof x.days === 'object' && !Array.isArray(x.days) &&
  Object.values(x.days).every(isDay);

const normalize = (x) => ({
  version: 1,
  settings: { ...defaultSettings(), ...x.settings },
  days: Object.fromEntries(Object.entries(x.days).map(([k, d]) => [k, {
    goalMinutes: d.goalMinutes,
    sessions: d.sessions.map((s) => ({ start: s.start, end: s.end ?? null })),
    manualTotalMinutes: d.manualTotalMinutes ?? null,
  }])),
});

export function createStore(storage = globalThis.localStorage, key = STORAGE_KEY) {
  let state = emptyState();
  const raw = storage.getItem(key);
  if (raw != null) {
    try {
      const parsed = JSON.parse(raw);
      if (isState(parsed)) state = normalize(parsed);
      else storage.setItem(`${key}.unreadable`, raw);
    } catch {
      storage.setItem(`${key}.unreadable`, raw); // keep it so nothing is lost silently
    }
  }

  const listeners = new Set();
  const commit = () => {
    storage.setItem(key, JSON.stringify(state));
    listeners.forEach((fn) => fn(state));
  };

  const getDay = (k) => {
    const d = state.days[k];
    return d
      ? structuredClone(d)
      : { goalMinutes: state.settings.defaultGoalMinutes, sessions: [], manualTotalMinutes: null };
  };
  const ensureDay = (k) => (state.days[k] ??= getDay(k));

  const openSession = () => {
    for (const [dayKey, d] of Object.entries(state.days)) {
      const index = d.sessions.findIndex((s) => s.end == null);
      if (index >= 0) return { dayKey, index };
    }
    return null;
  };

  return {
    get: () => structuredClone(state),
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    getDay,
    openSession,

    start(now) {
      if (openSession()) return false;
      const k = dateKey(now);
      if (getDay(k).manualTotalMinutes != null) return false;
      ensureDay(k).sessions.push({ start: now, end: null });
      commit();
      return true;
    },

    pause(now) {
      const open = openSession();
      if (!open) return false;
      const s = state.days[open.dayKey].sessions[open.index];
      s.end = Math.max(now, s.start);
      commit();
      return true;
    },

    setGoal(k, minutes) {
      ensureDay(k).goalMinutes = minutes;
      commit();
    },

    setManualTotal(k, minutes) {
      const d = ensureDay(k);
      d.manualTotalMinutes = minutes;
      if (minutes != null) d.sessions = [];
      commit();
    },

    // index === sessions.length adds a new session. `now` bounds edits to the past.
    editSession(k, index, { start, end }, now) {
      const d = getDay(k);
      const effectiveEnd = end ?? now;
      if (effectiveEnd < start) return { ok: false, error: 'end-before-start' };
      if (start > now || effectiveEnd > now) return { ok: false, error: 'in-future' };
      const overlaps = d.sessions.some((s, i) => i !== index && start < (s.end ?? now) && s.start < effectiveEnd);
      if (overlaps) return { ok: false, error: 'overlap' };
      if (end == null && openSession() && !(openSession().dayKey === k && openSession().index === index)) {
        return { ok: false, error: 'overlap' };
      }
      const target = ensureDay(k);
      target.sessions[index] = { start, end: end ?? null };
      target.sessions.sort((a, b) => a.start - b.start);
      if (target.manualTotalMinutes != null) target.manualTotalMinutes = null;
      commit();
      return { ok: true };
    },

    deleteSession(k, index) {
      const d = state.days[k];
      if (!d || !d.sessions[index]) return;
      d.sessions.splice(index, 1);
      commit();
    },

    updateSettings(partial) {
      state.settings = { ...state.settings, ...partial };
      commit();
    },

    exportJSON: () => JSON.stringify(state, null, 2),

    importJSON(text) {
      let parsed;
      try { parsed = JSON.parse(text); } catch { return { ok: false, error: 'invalid-json' }; }
      if (!isState(parsed)) return { ok: false, error: 'wrong-format' };
      state = normalize(parsed);
      commit();
      return { ok: true };
    },
  };
}
