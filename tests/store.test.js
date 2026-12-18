import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../src/store.js';

const memory = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};
const at = (d, h, min = 0) => new Date(2026, 11, d, h, min).getTime();

test('start then pause records one closed session', () => {
  const s = createStore(memory());
  assert.equal(s.start(at(18, 9)), true);
  assert.equal(s.pause(at(18, 12)), true);
  assert.deepEqual(s.getDay('2026-12-18').sessions, [{ start: at(18, 9), end: at(18, 12) }]);
});

test('second start while open is a no-op', () => {
  const s = createStore(memory());
  s.start(at(18, 9));
  assert.equal(s.start(at(18, 9, 1)), false);
  assert.equal(s.getDay('2026-12-18').sessions.length, 1);
});

test('pause without open session is a no-op', () => {
  const s = createStore(memory());
  assert.equal(s.pause(at(18, 9)), false);
});

test("pause next day closes yesterday's session", () => {
  const s = createStore(memory());
  s.start(at(17, 9));
  assert.deepEqual(s.openSession(), { dayKey: '2026-12-17', index: 0 });
  s.pause(at(18, 8));
  assert.deepEqual(s.getDay('2026-12-17').sessions, [{ start: at(17, 9), end: at(18, 8) }]);
  assert.equal(s.getDay('2026-12-18').sessions.length, 0);
  assert.equal(s.openSession(), null);
});

test('state survives reload', () => {
  const storage = memory();
  const a = createStore(storage);
  a.start(at(18, 9));
  a.setGoal('2026-12-18', 420);
  const b = createStore(storage);
  assert.equal(b.getDay('2026-12-18').goalMinutes, 420);
  assert.deepEqual(b.openSession(), { dayKey: '2026-12-18', index: 0 });
});

test('editSession rejects end before start', () => {
  const s = createStore(memory());
  s.start(at(18, 9)); s.pause(at(18, 10));
  assert.deepEqual(s.editSession('2026-12-18', 0, { start: at(18, 11), end: at(18, 10) }, at(18, 12)), { ok: false, error: 'end-before-start' });
  assert.equal(s.getDay('2026-12-18').sessions[0].start, at(18, 9));
});

test('editSession rejects overlap', () => {
  const s = createStore(memory());
  s.start(at(18, 9)); s.pause(at(18, 10));
  s.start(at(18, 11)); s.pause(at(18, 12));
  assert.deepEqual(s.editSession('2026-12-18', 1, { start: at(18, 9, 30), end: at(18, 12) }, at(18, 13)), { ok: false, error: 'overlap' });
});

test('editSession rejects the future', () => {
  const s = createStore(memory());
  s.start(at(18, 9)); s.pause(at(18, 10));
  assert.deepEqual(s.editSession('2026-12-18', 0, { start: at(18, 9), end: at(18, 15) }, at(18, 12)), { ok: false, error: 'in-future' });
});

test('editSession accepts a valid change and adds a new session at index = length', () => {
  const s = createStore(memory());
  assert.deepEqual(s.editSession('2026-12-10', 0, { start: at(10, 9), end: at(10, 17) }, at(18, 12)), { ok: true });
  assert.deepEqual(s.editSession('2026-12-10', 0, { start: at(10, 8), end: at(10, 17) }, at(18, 12)), { ok: true });
  assert.deepEqual(s.getDay('2026-12-10').sessions, [{ start: at(10, 8), end: at(10, 17) }]);
});

test('deleteSession removes it', () => {
  const s = createStore(memory());
  s.start(at(18, 9)); s.pause(at(18, 10));
  s.deleteSession('2026-12-18', 0);
  assert.equal(s.getDay('2026-12-18').sessions.length, 0);
});

test('setManualTotal clears sessions', () => {
  const s = createStore(memory());
  s.start(at(18, 9)); s.pause(at(18, 10));
  s.setManualTotal('2026-12-18', 450);
  assert.equal(s.getDay('2026-12-18').manualTotalMinutes, 450);
  assert.equal(s.getDay('2026-12-18').sessions.length, 0);
});

test('start refuses on a manual-total day', () => {
  const s = createStore(memory());
  s.setManualTotal('2026-12-18', 450);
  assert.equal(s.start(at(18, 9)), false);
  s.setManualTotal('2026-12-18', null);
  assert.equal(s.start(at(18, 9)), true);
});

test('importJSON rejects garbage and keeps data', () => {
  const s = createStore(memory());
  s.setGoal('2026-12-18', 300);
  assert.deepEqual(s.importJSON('{'), { ok: false, error: 'invalid-json' });
  assert.deepEqual(s.importJSON('{"a":1}'), { ok: false, error: 'wrong-format' });
  assert.deepEqual(s.importJSON('{"version":1,"settings":{},"days":{"2026-12-01":{"goalMinutes":"x","sessions":[]}}}'), { ok: false, error: 'wrong-format' });
  assert.equal(s.getDay('2026-12-18').goalMinutes, 300);
});

test('export then import round-trips', () => {
  const a = createStore(memory());
  a.start(at(18, 9)); a.pause(at(18, 10)); a.setManualTotal('2026-12-01', 400);
  a.updateSettings({ defaultGoalMinutes: 420 });
  const b = createStore(memory());
  assert.deepEqual(b.importJSON(a.exportJSON()), { ok: true });
  assert.deepEqual(b.get(), a.get());
});

test('getDay default uses defaultGoalMinutes 480 and is not saved', () => {
  const s = createStore(memory());
  assert.deepEqual(s.getDay('2026-12-18'), { goalMinutes: 480, sessions: [], manualTotalMinutes: null });
  assert.deepEqual(s.get().days, {});
});

test('subscribe is called after mutations', () => {
  const s = createStore(memory());
  let calls = 0;
  const off = s.subscribe(() => calls++);
  s.start(at(18, 9));
  off();
  s.pause(at(18, 10));
  assert.equal(calls, 1);
});

test('corrupt storage falls back to defaults without throwing', () => {
  const storage = memory();
  storage.setItem('worktime.v1', '{oops');
  const s = createStore(storage);
  assert.equal(s.get().settings.defaultGoalMinutes, 480);
});
