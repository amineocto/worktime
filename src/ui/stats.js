import { h } from './dom.js';

export function renderStats(root) {
  root.replaceChildren(h('h1', { class: 'date' }, 'Stats'), h('p', { class: 'empty' }, 'Coming soon.'));
}
