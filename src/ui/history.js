import { h } from './dom.js';

export function renderHistory(root) {
  root.replaceChildren(h('h1', { class: 'date' }, 'History'), h('p', { class: 'empty' }, 'Coming soon.'));
}
