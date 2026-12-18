import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_MESSAGES, pickMessage } from '../src/messages.js';
import { createStore } from '../src/store.js';

const settings = (o) => ({ messageMode: 'random', fixedMessageId: null, messages: DEFAULT_MESSAGES, ...o });

test('at least 10 default messages with unique ids, all enabled', () => {
  assert.ok(DEFAULT_MESSAGES.length >= 10);
  assert.equal(new Set(DEFAULT_MESSAGES.map((m) => m.id)).size, DEFAULT_MESSAGES.length);
  assert.ok(DEFAULT_MESSAGES.every((m) => m.enabled && m.text.length > 0));
});

test('fixed mode returns that message', () => {
  const m = DEFAULT_MESSAGES[3];
  assert.equal(pickMessage(settings({ messageMode: 'fixed', fixedMessageId: m.id })), m.text);
});

test('fixed mode with missing id falls back to random enabled', () => {
  assert.equal(pickMessage(settings({ messageMode: 'fixed', fixedMessageId: 'gone' }), () => 0), DEFAULT_MESSAGES[0].text);
});

test('random picks only among enabled', () => {
  const messages = [{ id: 'a', text: 'A', enabled: false }, { id: 'b', text: 'B', enabled: true }];
  assert.equal(pickMessage(settings({ messages }), () => 0), 'B');
  assert.equal(pickMessage(settings({ messages }), () => 0.999), 'B');
});

test('none enabled gives the plain fallback', () => {
  assert.equal(pickMessage(settings({ messages: [{ id: 'a', text: 'A', enabled: false }] })), 'Goal reached! 🎉');
});

test('a new store starts with the default messages', () => {
  const m = new Map();
  const s = createStore({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) });
  assert.deepEqual(s.get().settings.messages, DEFAULT_MESSAGES);
});
