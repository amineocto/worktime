import { h } from './dom.js';

export function renderSettings(root) {
  root.replaceChildren(h('h1', { class: 'date' }, 'Settings'), h('p', { class: 'empty' }, 'Coming soon.'));
}
