import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shortcutURL, setInput, alarmActionAfter } from '../src/alarm.js';

const on = { alarmEnabled: true, messageMode: 'random', fixedMessageId: null, messages: [{ id: 'x', text: 'Go home', enabled: true }] };
const off = { ...on, alarmEnabled: false };
const running = { goalMinutes: 480, sessions: [{ start: new Date(2026, 11, 18, 9).getTime(), end: null }], manualTotalMinutes: null };
const paused = { ...running, sessions: [{ start: new Date(2026, 11, 18, 9).getTime(), end: new Date(2026, 11, 18, 10).getTime() }] };
const now = new Date(2026, 11, 18, 9, 0).getTime();

test('shortcutURL exact', () => {
  assert.equal(shortcutURL('clear'), 'shortcuts://run-shortcut?name=Worktime%20Alarm&input=text&text=clear');
  assert.equal(shortcutURL('set|17:48|Worktime: a b'), 'shortcuts://run-shortcut?name=Worktime%20Alarm&input=text&text=set%7C17%3A48%7CWorktime%3A%20a%20b');
});

test('setInput formats time and escapes pipes', () => {
  assert.equal(setInput(new Date(2026, 11, 18, 17, 48).getTime(), 'a|b'), 'set|17:48|Worktime: a/b');
});

test('alarm off → none', () => assert.deepEqual(alarmActionAfter('start', running, now, off), { kind: 'none' }));
test('start while running → set at finish time', () => assert.deepEqual(alarmActionAfter('start', running, now, on), { kind: 'set', input: 'set|17:00|Worktime: Go home' }));
test('edit while running → set', () => assert.equal(alarmActionAfter('edit', running, now, on).kind, 'set'));
test('start with goal already reached → none', () => {
  const done = { ...running, goalMinutes: 30 };
  assert.deepEqual(alarmActionAfter('start', done, new Date(2026, 11, 18, 10).getTime(), on), { kind: 'none' });
});
test('pause → clear', () => assert.deepEqual(alarmActionAfter('pause', paused, now, on), { kind: 'clear', input: 'clear' }));
test('edit while paused → none', () => assert.deepEqual(alarmActionAfter('edit', paused, now, on), { kind: 'none' }));
test('edit while running that reaches the goal → clear', () => {
  const done = { ...running, goalMinutes: 30 };
  assert.deepEqual(alarmActionAfter('edit', done, new Date(2026, 11, 18, 10).getTime(), on), { kind: 'clear', input: 'clear' });
});
test('alarm time rounds up to the next minute, never early', () => {
  assert.equal(setInput(new Date(2026, 11, 18, 17, 0, 30).getTime(), 'x'), 'set|17:01|Worktime: x');
});
test('disable → clear even though the alarm is now off', () => {
  assert.deepEqual(alarmActionAfter('disable', running, now, off), { kind: 'clear', input: 'clear' });
});
test('disable while paused → none', () => {
  assert.deepEqual(alarmActionAfter('disable', paused, now, off), { kind: 'none' });
});
