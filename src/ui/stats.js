// Stats: this week or this month, bars against each day's goal, and the totals.
import { h, svg } from './dom.js';
import { dateKey, addDays, startOfWeek, formatDuration, keyToDate } from '../time.js';
import { weekSummary, monthSummary } from '../stats.js';

const view = { mode: 'week', anchor: null };
const H = 3_600_000;

const signed = (ms) => (ms >= 0 ? `+${formatDuration(ms)}` : formatDuration(ms));

function title(mode, anchor) {
  const d = keyToDate(anchor);
  if (mode === 'month') return d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  const end = keyToDate(addDays(anchor, 6));
  const fmt = (x, o) => x.toLocaleDateString('en-GB', o);
  return `${fmt(d, { day: 'numeric', month: 'short' })} – ${fmt(end, { day: 'numeric', month: 'short' })}`;
}

function chart(summary, mode) {
  const n = summary.days.length;
  const W = 340, Hh = 170, top = 10, bottom = 22;
  const max = Math.max(...summary.days.map((d) => Math.max(d.workedMs, d.goalMs)), 8 * H);
  const slot = W / n;
  const bw = Math.max(3, slot * (mode === 'week' ? 0.56 : 0.62));
  const y = (ms) => top + (Hh - top - bottom) * (1 - ms / max);
  const bars = summary.days.map((d, i) => {
    const x = i * slot + (slot - bw) / 2;
    const cls = !d.hasData ? 'bar-empty' : d.metGoal ? 'bar-met' : 'bar-short';
    const hgt = d.hasData ? Math.max(3, Hh - bottom - y(d.workedMs)) : 3;
    const label = mode === 'week'
      ? keyToDate(d.key).toLocaleDateString('en-GB', { weekday: 'narrow' })
      : (i === 0 || (i + 1) % 5 === 0 ? String(i + 1) : '');
    return `
      <rect class="${cls}" x="${x}" y="${Hh - bottom - hgt}" width="${bw}" height="${hgt}" rx="${Math.min(6, bw / 2)}"/>
      <line class="goal-tick" x1="${x - 2}" x2="${x + bw + 2}" y1="${y(d.goalMs)}" y2="${y(d.goalMs)}"/>
      <text x="${x + bw / 2}" y="${Hh - 6}">${label}</text>`;
  }).join('');
  return svg(`<svg class="chart" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Hours per day against each day's goal">${bars}</svg>`);
}

export function renderStats(root, store, now) {
  const today = dateKey(now);
  view.anchor ??= startOfWeek(today);
  const state = store.get();
  const d = keyToDate(view.anchor);
  const summary = view.mode === 'week'
    ? weekSummary(state, view.anchor, now)
    : monthSummary(state, d.getFullYear(), d.getMonth() + 1, now);

  const setMode = (mode) => {
    view.mode = mode;
    view.anchor = mode === 'week' ? startOfWeek(today) : `${today.slice(0, 8)}01`;
    renderStats(root, store, Date.now());
  };
  const shift = (n) => {
    if (view.mode === 'week') view.anchor = addDays(view.anchor, 7 * n);
    else {
      const m = new Date(d.getFullYear(), d.getMonth() + n, 1);
      view.anchor = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}-01`;
    }
    renderStats(root, store, Date.now());
  };

  const figure = (value, label) => h('div', { class: 'figure' }, h('div', { class: 'figure-value' }, value), h('div', { class: 'figure-label' }, label));

  root.replaceChildren(...[
    h('div', { class: 'segmented', role: 'tablist' },
      ['week', 'month'].map((m) => h('button', { role: 'tab', 'aria-selected': String(view.mode === m), onclick: () => setMode(m) }, m === 'week' ? 'Week' : 'Month'))),
    h('header', { class: 'top' },
      h('button', { class: 'nav-arrow', 'aria-label': `Previous ${view.mode}`, onclick: () => shift(-1) }, '‹'),
      h('h1', { class: 'date' }, title(view.mode, view.anchor)),
      h('button', { class: 'nav-arrow', 'aria-label': `Next ${view.mode}`, onclick: () => shift(1) }, '›')),
    summary.daysWithData === 0
      ? h('p', { class: 'empty stats-empty' }, `No hours yet this ${view.mode}. Days you work show up here.`)
      : [
          h('div', { class: 'total' }, h('span', { class: 'total-value' }, formatDuration(summary.totalMs)), h('span', { class: 'total-label' }, ' worked')),
          chart(summary, view.mode),
          h('div', { class: 'figures' },
            figure(formatDuration(summary.avgMsPerWorkedDay), 'Average per day worked'),
            figure(`${summary.daysGoalMet} / ${summary.daysWithData}`, 'Days goal met'),
            figure(signed(summary.balanceMs), summary.balanceMs >= 0 ? 'Ahead of your goals' : 'Behind your goals'),
            figure(String(summary.daysWithData), 'Days worked')),
        ],
  ].flat().filter(Boolean));
}
