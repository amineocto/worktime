// Boot, tab bar, and the once-a-second refresh.
import { h, svg } from './dom.js';
import { createStore } from '../store.js';
import { renderToday } from './today.js';
import { renderHistory } from './history.js';
import { renderStats } from './stats.js';
import { renderSettings } from './settings.js';

const ICONS = {
  today: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
  history: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  stats: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20V12M10 20V6M15 20v-9M20 20V9"/></svg>',
  settings: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>',
};

const TABS = [
  { id: 'today', label: 'Today', render: renderToday },
  { id: 'history', label: 'History', render: renderHistory },
  { id: 'stats', label: 'Stats', render: renderStats },
  { id: 'settings', label: 'Settings', render: renderSettings },
];

export function mountApp() {
  const store = createStore();
  const screen = document.getElementById('screen');
  const nav = document.getElementById('tabs');
  let current = TABS.find((t) => `#${t.id}` === location.hash) ?? TABS[0];
  let tick = null;

  const draw = () => {
    if (document.querySelector('dialog[open]')) return; // never redraw under an open sheet
    const scroll = window.scrollY;
    tick = current.render(screen, store, Date.now()) || null;
    window.scrollTo(0, scroll);
    nav.querySelectorAll('button').forEach((b) => b.setAttribute('aria-current', b.dataset.tab === current.id ? 'page' : 'false'));
  };

  nav.replaceChildren(...TABS.map((t) =>
    h('button', { 'data-tab': t.id, onclick: () => {
      current = t;
      history.replaceState(null, '', `#${t.id}`);
      window.scrollTo(0, 0);
      draw();
    } }, svg(ICONS[t.id]), h('span', {}, t.label))));

  store.subscribe(() => queueMicrotask(draw));
  setInterval(() => tick?.(Date.now()), 1000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') draw(); });
  draw();
  window.__worktime = store; // handy for debugging from the console
}
