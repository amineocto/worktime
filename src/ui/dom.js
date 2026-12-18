// Tiny DOM helpers and bottom-sheet dialogs.
import { parseDuration, formatDuration, formatClock, keyToDate, resolveEnd } from '../time.js';

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : String(c));
  return el;
}

export const svg = (markup) => {
  const t = document.createElement('template');
  t.innerHTML = markup.trim();
  return t.content.firstElementChild;
};

// Opens a bottom sheet. `build(close)` returns the sheet content; resolves with what close() gets.
export function sheet(build) {
  return new Promise((resolve) => {
    const dlg = h('dialog', { class: 'sheet' });
    const close = (value) => { dlg.close(); dlg.remove(); resolve(value); };
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(null); });
    dlg.addEventListener('click', (e) => { if (e.target === dlg) close(null); });
    dlg.append(h('div', { class: 'sheet-body' }, build(close)));
    document.body.append(dlg);
    dlg.showModal();
  });
}

export const confirmDialog = (message, confirmLabel, { danger = false } = {}) =>
  sheet((close) => [
    h('p', { class: 'sheet-text' }, message),
    h('button', { class: danger ? 'btn btn-danger' : 'btn btn-primary', onclick: () => close(true) }, confirmLabel),
    h('button', { class: 'btn btn-quiet', onclick: () => close(false) }, 'Cancel'),
  ]).then(Boolean);

export const promptDuration = (title, initialMinutes, hint = 'For example 8, 7.5, 7:30 or 7h30') =>
  sheet((close) => {
    const input = h('input', {
      class: 'field', inputmode: 'decimal', autocomplete: 'off',
      value: initialMinutes != null ? formatDuration(initialMinutes * 60000).replace(' ', '') : '',
      'aria-label': title,
    });
    const error = h('p', { class: 'field-error', role: 'alert' });
    const save = () => {
      const m = parseDuration(input.value);
      if (m == null) { error.textContent = 'Type hours like 8, 7.5, 7:30 or 7h30 (up to 24h).'; return; }
      close(m);
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); });
    setTimeout(() => { input.focus(); input.select(); }, 50);
    return [
      h('h2', { class: 'sheet-title' }, title),
      input,
      h('p', { class: 'field-hint' }, hint),
      error,
      h('button', { class: 'btn btn-primary', onclick: save }, 'Save'),
      h('button', { class: 'btn btn-quiet', onclick: () => close(null) }, 'Cancel'),
    ];
  });

const toTimeValue = (ts) => (ts == null ? '' : formatClock(ts));
const fromTimeValue = (dayKey, value) => {
  const [hh, mm] = value.split(':').map(Number);
  const d = keyToDate(dayKey);
  d.setHours(hh, mm, 0, 0);
  return d.getTime();
};

// Edit (or add) a session. Resolves {start, end} | {delete:true} | null.
// `validate({start,end})` returns an error string or null; the sheet stays open on error.
export const promptSession = ({ title, dayKey, session, canDelete, isOpen, validate }) =>
  sheet((close) => {
    const start = h('input', { class: 'field', type: 'time', value: toTimeValue(session?.start), 'aria-label': 'Start' });
    const end = h('input', { class: 'field', type: 'time', value: toTimeValue(session?.end), 'aria-label': 'End' });
    const error = h('p', { class: 'field-error', role: 'alert' });
    const save = () => {
      if (!start.value || (!isOpen && !end.value)) { error.textContent = 'Fill in both times.'; return; }
      const s = fromTimeValue(dayKey, start.value);
      let e = end.value ? resolveEnd(s, fromTimeValue(dayKey, end.value)) : null;
      if (end.value && e == null) { error.textContent = 'The end time is before the start time.'; return; }
      const problem = validate({ start: s, end: e });
      if (problem) { error.textContent = problem; return; }
      close({ start: s, end: e });
    };
    return [
      h('h2', { class: 'sheet-title' }, title),
      h('div', { class: 'time-pair' },
        h('label', {}, h('span', {}, 'Start'), start),
        h('label', {}, h('span', {}, 'End'), end)),
      h('p', { class: 'field-hint' }, isOpen
        ? 'Still running. Set an end time to close this session, for example if you forgot to pause.'
        : 'An evening start with an early-morning end counts as ending after midnight.'),
      error,
      h('button', { class: 'btn btn-primary', onclick: save }, 'Save'),
      canDelete ? h('button', { class: 'btn btn-danger-quiet', onclick: () => close({ delete: true }) }, 'Delete session') : null,
      h('button', { class: 'btn btn-quiet', onclick: () => close(null) }, 'Cancel'),
    ];
  });

export const EDIT_ERRORS = {
  'end-before-start': 'The end time is before the start time.',
  overlap: 'This overlaps another session on that day.',
  'in-future': "That time hasn't happened yet.",
};
