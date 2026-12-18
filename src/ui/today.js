// Today: ring, Start/Pause, today's goal and sessions.
import { h, svg, confirmDialog, promptDuration, promptSession, EDIT_ERRORS } from './dom.js';
import {
  dateKey, dayWorkedMs, remainingMs, finishTime, formatDuration, formatDurationSeconds, formatClock, sessionMs, keyToDate, isRunning,
} from '../time.js';
import { alarmActionAfter, shortcutURL } from '../alarm.js';
import { pickMessage } from '../messages.js';

const R = 118;
const C = 2 * Math.PI * R;
const LONG_RUN_MS = 14 * 3_600_000;

export const longDate = (key) =>
  keyToDate(key).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

// Runs the alarm Shortcut if needed. Always after the data is saved.
export function syncAlarm(store, event, dayKey, now) {
  const action = alarmActionAfter(event, store.getDay(dayKey), now, store.get().settings);
  if (action.kind !== 'none') location.href = shortcutURL(action.input);
}

// Add (index === sessions.length) or edit/delete one session of a day, with validation in the sheet.
export async function editSessionFlow(store, key, index) {
  const day = store.getDay(key);
  const s = index < day.sessions.length ? day.sessions[index] : null;
  if (day.manualTotalMinutes != null && !s) {
    const ok = await confirmDialog(
      `This day has a typed total of ${formatDuration(day.manualTotalMinutes * 60000)}. Adding a session removes the typed total.`,
      'Add session',
    );
    if (!ok) return;
  }
  const result = await promptSession({
    title: s ? 'Edit session' : 'Add session',
    dayKey: key,
    session: s,
    isOpen: s != null && s.end == null,
    canDelete: s != null,
    validate: (v) => {
      const r = store.editSession(key, index, v, Date.now());
      return r.ok ? null : EDIT_ERRORS[r.error];
    },
  });
  if (result?.delete) {
    if (await confirmDialog('Delete this session?', 'Delete session', { danger: true })) {
      store.deleteSession(key, index);
      syncAlarm(store, s?.end == null ? 'pause' : 'edit', key, Date.now());
    }
  } else if (result) {
    const closedIt = s != null && s.end == null && result.end != null;
    syncAlarm(store, closedIt ? 'pause' : 'edit', key, Date.now());
  }
}

// Ignores a second tap that lands on the freshly swapped Start/Pause button.
let lastToggle = 0;
const TOGGLE_GUARD_MS = 700;

// The day Today shows: the open session's day (even if it started yesterday), else today.
const currentDayKey = (store, now) => store.openSession()?.dayKey ?? dateKey(now);

export function renderToday(root, store, now) {
  const key = currentDayKey(store, now);
  const isToday = key === dateKey(now);
  const day = store.getDay(key);
  const running = isRunning(day);
  const open = store.openSession();
  const openStart = open ? day.sessions[open.index].start : null;

  const ring = svg(`
    <svg class="ring" viewBox="0 0 260 260" aria-hidden="true">
      <circle class="ring-track" cx="130" cy="130" r="${R}"/>
      <circle class="ring-fill" cx="130" cy="130" r="${R}" stroke-dasharray="${C}" stroke-dashoffset="${C}" transform="rotate(-90 130 130)"/>
      <circle class="ring-over" cx="130" cy="130" r="${R}" stroke-dasharray="${C}" stroke-dashoffset="${C}" transform="rotate(-90 130 130)"/>
    </svg>`);
  const worked = h('div', { class: 'big-number' });
  const left = h('div', { class: 'ring-left' });
  const finish = h('div', { class: 'ring-finish' });

  const toggle = async () => {
    const t = Date.now();
    if (t - lastToggle < TOGGLE_GUARD_MS) return;
    lastToggle = t;
    if (running) {
      store.pause(t);
      syncAlarm(store, 'pause', key, t);
      return;
    }
    const today = dateKey(t);
    const td = store.getDay(today);
    if (td.manualTotalMinutes != null) {
      const ok = await confirmDialog(
        `Today has a typed total of ${formatDuration(td.manualTotalMinutes * 60000)}. Start live tracking instead? The typed total will be removed.`,
        'Start tracking',
      );
      if (!ok) return;
      store.setManualTotal(today, null);
    }
    if (store.start(Date.now())) syncAlarm(store, 'start', today, Date.now());
  };

  const editGoal = async () => {
    const m = await promptDuration(isToday ? "Today's goal" : 'Goal for that day', day.goalMinutes);
    if (m == null) return;
    store.setGoal(key, m);
    syncAlarm(store, 'edit', key, Date.now());
  };

  const editSession = (index) => editSessionFlow(store, key, index);

  const banner = running && openStart != null && (now - openStart > LONG_RUN_MS || !isToday)
    ? h('div', { class: 'banner', role: 'status' },
        h('strong', {}, 'Forgot to pause?'),
        ` This session has been running since ${isToday ? '' : 'yesterday '}${formatClock(openStart)}. Tap it below to fix the end time, or pause now.`)
    : null;

  const sessionRows = day.sessions.map((s, i) =>
    h('li', {},
      h('button', { class: 'session', onclick: () => editSession(i) },
        h('span', { class: 'session-times' }, `${formatClock(s.start)} – ${s.end == null ? 'now' : formatClock(s.end)}`),
        h('span', { class: 'session-len', 'data-live': s.end == null ? String(i) : null }, formatDurationSeconds(sessionMs(s, now))))));

  root.replaceChildren(...[
    h('header', { class: 'top' },
      h('h1', { class: 'date' }, isToday ? longDate(key) : `${longDate(key)} (still running)`),
      h('button', { class: 'goal-chip', onclick: editGoal, 'aria-label': 'Change goal' },
        'Goal ', h('strong', {}, formatDuration(day.goalMinutes * 60000)))),
    banner,
    h('section', { class: 'dial' }, ring, h('div', { class: 'dial-center' }, h('div', { class: 'ring-label' }, 'Worked'), worked, left, finish)),
    day.manualTotalMinutes != null
      ? h('p', { class: 'note' }, `Typed total for today: ${formatDuration(day.manualTotalMinutes * 60000)}.`)
      : null,
    h('button', { class: `btn btn-main ${running ? 'is-running' : ''}`, onclick: toggle }, running ? 'Pause' : 'Start'),
    h('section', { class: 'sessions' },
      h('div', { class: 'section-head' },
        h('h2', {}, 'Sessions'),
        h('button', { class: 'link', onclick: () => editSession(day.sessions.length) }, 'Add session')),
      sessionRows.length
        ? h('ul', { class: 'session-list' }, sessionRows)
        : h('p', { class: 'empty' }, 'Tap Start when you begin working. Each pause ends a session.')),
  ].filter(Boolean));

  const tick = (t) => {
    const d = store.getDay(key);
    const w = dayWorkedMs(d, t);
    const rem = remainingMs(d, t);
    const goalMs = d.goalMinutes * 60000 || 1;
    const p = Math.min(1, w / goalMs);
    const over = Math.min(1, Math.max(0, (w - goalMs) / goalMs));
    ring.querySelector('.ring-fill').setAttribute('stroke-dashoffset', String(C * (1 - p)));
    ring.querySelector('.ring-over').setAttribute('stroke-dashoffset', String(C * (1 - over)));
    root.querySelector('.dial').classList.toggle('is-done', rem <= 0 && w > 0);
    worked.textContent = formatDuration(w);
    // Left is derived from the displayed (whole-minute) worked time so the two always add up to the goal.
    const shownLeft = goalMs - Math.floor(w / 60000) * 60000;
    left.textContent = rem > 0 ? `${formatDuration(shownLeft)} left` : `${formatDuration(-rem)} over goal`;
    const f = finishTime(d, t);
    finish.textContent = f ? `Done at about ${formatClock(f)}` : rem <= 0 && w > 0 ? 'Goal reached' : 'Paused';
    root.querySelectorAll('[data-live]').forEach((el) => {
      el.textContent = formatDurationSeconds(sessionMs(d.sessions[Number(el.dataset.live)], t));
    });
    maybeCelebrate(store, key, d, t, rem);
  };
  tick(now);
  return tick;
}

function maybeCelebrate(store, key, day, now, rem) {
  if (!isRunning(day) || rem > 0) return;
  const flag = `celebrated:${key}`;
  if (sessionStorage.getItem(flag) || localStorage.getItem(flag)) return;
  localStorage.setItem(flag, '1');
  const overlay = h('div', { class: 'celebrate', role: 'alertdialog', 'aria-label': 'Goal reached' },
    h('div', { class: 'celebrate-card' },
      h('p', { class: 'celebrate-kicker' }, `Goal reached: ${formatDuration(day.goalMinutes * 60000)}`),
      h('p', { class: 'celebrate-msg' }, pickMessage(store.get().settings)),
      h('button', { class: 'btn btn-primary', onclick: () => overlay.remove() }, 'Nice')));
  document.body.append(overlay);
}
