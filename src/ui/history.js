// History: month calendar, and a detail panel for the selected day.
import { h, confirmDialog, promptDuration } from './dom.js';
import { dateKey, dayWorkedMs, daysInMonth, formatDuration, formatDurationSeconds, formatClock, sessionMs, keyToDate } from '../time.js';
import { editSessionFlow, longDate, syncAlarm } from './today.js';

const view = { year: null, month: null, selected: null };
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const shortHours = (ms) => {
  const m = Math.floor(ms / 60000);
  return m % 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}` : `${m / 60}h`;
};

export function renderHistory(root, store, now) {
  const todayKey = dateKey(now);
  if (view.year == null) {
    const d = new Date(now);
    view.year = d.getFullYear();
    view.month = d.getMonth() + 1;
    view.selected = todayKey;
  }
  const state = store.get();
  const keys = daysInMonth(view.year, view.month);
  const lead = (keyToDate(keys[0]).getDay() + 6) % 7;
  const title = keyToDate(keys[0]).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

  const shift = (n) => {
    const d = new Date(view.year, view.month - 1 + n, 1);
    view.year = d.getFullYear();
    view.month = d.getMonth() + 1;
    renderHistory(root, store, Date.now());
  };
  const select = (k) => { view.selected = k; renderHistory(root, store, Date.now()); };

  const cells = keys.map((k) => {
    const rec = state.days[k];
    const worked = rec ? dayWorkedMs(rec, now) : 0;
    const status = worked <= 0 ? 'none' : worked >= rec.goalMinutes * 60000 ? 'met' : 'short';
    const label = `${longDate(k)}, ${worked > 0 ? formatDuration(worked) : 'no hours'}${status === 'met' ? ', goal met' : ''}`;
    return h('button', {
      class: `cal-day is-${status}${k === todayKey ? ' is-today' : ''}${k === view.selected ? ' is-selected' : ''}${k > todayKey ? ' is-future' : ''}`,
      'aria-label': label, 'aria-pressed': String(k === view.selected),
      onclick: () => select(k),
    }, h('span', { class: 'cal-num' }, String(Number(k.slice(8)))), h('span', { class: 'cal-hours' }, worked > 0 ? shortHours(worked) : ''));
  });

  root.replaceChildren(
    h('header', { class: 'top' },
      h('button', { class: 'nav-arrow', 'aria-label': 'Previous month', onclick: () => shift(-1) }, '‹'),
      h('h1', { class: 'date' }, title),
      h('button', { class: 'nav-arrow', 'aria-label': 'Next month', onclick: () => shift(1) }, '›')),
    h('div', { class: 'cal' },
      WEEKDAYS.map((w) => h('span', { class: 'cal-head' }, w)),
      Array.from({ length: lead }, () => h('span', {})),
      cells),
    h('p', { class: 'legend' },
      h('span', { class: 'dot is-met' }), 'Goal met ',
      h('span', { class: 'dot is-short' }), 'Under goal'),
    dayDetail(store, view.selected, todayKey, now),
  );
}

function dayDetail(store, key, todayKey, now) {
  if (!key) return null;
  const day = store.getDay(key);
  const worked = dayWorkedMs(day, now);
  if (key > todayKey) {
    return h('section', { class: 'detail' }, h('h2', {}, longDate(key)), h('p', { class: 'empty' }, "This day hasn't happened yet."));
  }

  const editGoal = async () => {
    const m = await promptDuration('Goal for that day', day.goalMinutes);
    if (m != null) { store.setGoal(key, m); syncAlarm(store, 'edit', key, Date.now()); }
  };
  const enterTotal = async () => {
    if (day.sessions.length) {
      const n = day.sessions.length;
      const ok = await confirmDialog(`This replaces the ${n} session${n > 1 ? 's' : ''} of that day with one typed total.`, 'Enter total');
      if (!ok) return;
    }
    const m = await promptDuration('Hours worked that day', day.manualTotalMinutes ?? (worked > 0 ? Math.floor(worked / 60000) : null));
    if (m == null) return;
    const wasOpen = day.sessions.some((s) => s.end == null);
    store.setManualTotal(key, m);
    if (wasOpen) syncAlarm(store, 'pause', key, Date.now());
  };
  const clearTotal = async () => {
    if (await confirmDialog('Remove the typed total for that day?', 'Remove total', { danger: true })) store.setManualTotal(key, null);
  };

  return h('section', { class: 'detail' },
    h('div', { class: 'section-head' },
      h('h2', {}, longDate(key)),
      h('button', { class: 'goal-chip', onclick: editGoal, 'aria-label': 'Change goal for that day' }, 'Goal ', h('strong', {}, formatDuration(day.goalMinutes * 60000)))),
    h('p', { class: 'detail-total' }, worked > 0 ? `${formatDuration(worked)} worked` : 'No hours yet'),
    day.manualTotalMinutes != null
      ? h('div', {},
          h('p', { class: 'note' }, 'Typed total, no sessions.'),
          h('button', { class: 'btn btn-quiet', onclick: enterTotal }, 'Change total'),
          h('button', { class: 'btn btn-danger-quiet', onclick: clearTotal }, 'Remove total'))
      : h('div', {},
          day.sessions.length
            ? h('ul', { class: 'session-list' }, day.sessions.map((s, i) => h('li', {},
                h('button', { class: 'session', onclick: () => editSessionFlow(store, key, i) },
                  h('span', { class: 'session-times' }, `${formatClock(s.start)} – ${s.end == null ? 'now' : formatClock(s.end)}`),
                  h('span', { class: 'session-len' }, formatDurationSeconds(sessionMs(s, now)))))))
            : null,
          h('div', { class: 'detail-actions' },
            h('button', { class: 'btn btn-soft', onclick: () => editSessionFlow(store, key, day.sessions.length) }, 'Add session'),
            h('button', { class: 'btn btn-soft', onclick: enterTotal }, 'Enter total'))),
  );
}
