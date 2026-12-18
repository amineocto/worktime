// Settings: default goal, alarm + Shortcut setup, messages, backup.
import { h, sheet, confirmDialog, promptDuration } from './dom.js';
import { formatDuration, dateKey } from '../time.js';
import { shortcutURL, setInput, SHORTCUT_NAME, LABEL_PREFIX } from '../alarm.js';
import { syncAlarm } from './today.js';
import { pickMessage, FALLBACK_MESSAGE } from '../messages.js';

const notice = { text: '', error: false, timer: null };
const say = (root, store, text, error = false) => {
  Object.assign(notice, { text, error });
  clearTimeout(notice.timer);
  notice.timer = setTimeout(() => { notice.text = ''; }, 6000);
  renderSettings(root, store);
};

const editMessage = (initial) =>
  sheet((close) => {
    const input = h('textarea', { class: 'field field-text', rows: '3', maxlength: '140', 'aria-label': 'Message' }, initial ?? '');
    const save = () => { const v = input.value.trim(); if (v) close(v); };
    setTimeout(() => input.focus(), 50);
    return [
      h('h2', { class: 'sheet-title' }, initial ? 'Edit message' : 'New message'),
      input,
      h('button', { class: 'btn btn-primary', onclick: save }, 'Save'),
      h('button', { class: 'btn btn-quiet', onclick: () => close(null) }, 'Cancel'),
    ];
  });

function shortcutSteps() {
  return h('ol', { class: 'steps' },
    h('li', {}, 'Open the Shortcuts app, tap +, and name the shortcut exactly ', h('strong', {}, SHORTCUT_NAME), '.'),
    h('li', {}, 'In its settings (ⓘ), turn on ', h('strong', {}, 'Receive input'), ' and choose ', h('strong', {}, 'Text'), '.'),
    h('li', {}, 'Add ', h('strong', {}, 'Split Text'), ' on Shortcut Input, separator Custom ', h('code', {}, '|'), '.'),
    h('li', {}, 'Add ', h('strong', {}, 'Get All Alarms'), ', ', h('strong', {}, 'Filter'), ' where Label begins with ', h('code', {}, LABEL_PREFIX), ', then ', h('strong', {}, 'Delete Alarms'), '.'),
    h('li', {}, 'Add ', h('strong', {}, 'If'), ' First Item of the split text is ', h('code', {}, 'set'), ': get Item 2 (the time) and Item 3 (the label), then ', h('strong', {}, 'Create Alarm'), ' at that time with that label. End If.'));
}

export function renderSettings(root, store) {
  const s = store.get().settings;
  const update = (partial) => store.updateSettings(partial);

  const editDefaultGoal = async () => {
    const m = await promptDuration('Default daily goal', s.defaultGoalMinutes, 'Used for every day you haven\'t set a goal for.');
    if (m != null) update({ defaultGoalMinutes: m });
  };

  const testAlarm = () => {
    location.href = shortcutURL(setInput(Date.now() + 60_000, pickMessage(s)));
  };

  const setMessages = (messages, extra = {}) => update({ messages, ...extra });
  const toggleMsg = (id) => setMessages(s.messages.map((m) => (m.id === id ? { ...m, enabled: !m.enabled } : m)));
  const changeMsg = async (m) => {
    const text = await editMessage(m.text);
    if (text) setMessages(s.messages.map((x) => (x.id === m.id ? { ...x, text } : x)));
  };
  const deleteMsg = async (m) => {
    if (!(await confirmDialog(`Delete “${m.text}”?`, 'Delete message', { danger: true }))) return;
    setMessages(s.messages.filter((x) => x.id !== m.id), s.fixedMessageId === m.id ? { fixedMessageId: null, messageMode: 'random' } : {});
  };
  const addMsg = async () => {
    const text = await editMessage('');
    if (text) setMessages([...s.messages, { id: `u${Date.now()}`, text, enabled: true }]);
  };

  const exportData = async () => {
    const name = `worktime-backup-${dateKey(Date.now())}.json`;
    const file = new File([store.exportJSON()], name, { type: 'application/json' });
    // On iPhone the share sheet is the reliable way out of a home-screen app ("Save to Files").
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'Worktime backup' });
        say(root, store, 'Backup shared. Make sure you saved it, for example to Files.');
      } catch (err) {
        if (err?.name !== 'AbortError') say(root, store, "The backup couldn't be shared. Try again.", true);
      }
      return;
    }
    const a = h('a', { href: URL.createObjectURL(file), download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    say(root, store, 'Backup saved.');
  };
  const fileInput = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, onchange: async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!(await confirmDialog('Restoring replaces all your current hours and settings with the ones in this file.', 'Restore backup', { danger: true }))) return;
    const r = store.importJSON(await file.text());
    say(root, store, r.ok ? 'Backup restored.' : r.error === 'invalid-json'
      ? "That file can't be read. Choose a Worktime backup file (.json)."
      : "That file isn't a Worktime backup. Nothing was changed.", !r.ok);
  } });

  const fixed = s.messageMode === 'fixed';
  const messageRows = s.messages.map((m) => h('li', { class: 'msg' },
    fixed
      ? h('input', { type: 'radio', name: 'fixed', checked: s.fixedMessageId === m.id, 'aria-label': 'Always use this message', onchange: () => update({ fixedMessageId: m.id }) })
      : h('input', { type: 'checkbox', checked: m.enabled, 'aria-label': 'Include in the rotation', onchange: () => toggleMsg(m.id) }),
    h('button', { class: 'msg-text', onclick: () => changeMsg(m) }, m.text),
    h('button', { class: 'msg-delete', 'aria-label': `Delete message: ${m.text}`, onclick: () => deleteMsg(m) }, '×')));

  root.replaceChildren(...[
    h('h1', { class: 'date page-title' }, 'Settings'),

    h('section', { class: 'group' },
      h('button', { class: 'row', onclick: editDefaultGoal },
        h('span', {}, 'Default daily goal'), h('strong', {}, formatDuration(s.defaultGoalMinutes * 60000)))),

    h('h2', { class: 'group-title' }, 'Goal alarm'),
    h('section', { class: 'group' },
      h('label', { class: 'row' },
        h('span', {}, 'Ring an alarm when I reach my goal'),
        h('input', { type: 'checkbox', class: 'switch', checked: s.alarmEnabled, onchange: (e) => {
          update({ alarmEnabled: e.target.checked });
          const open = store.openSession();
          if (!e.target.checked && open) syncAlarm(store, 'disable', open.dayKey, Date.now()); // remove the alarm already set
        } })),
      h('details', { class: 'row-details', open: !s.alarmEnabled ? true : null },
        h('summary', {}, 'Set up the alarm shortcut (once)'),
        h('p', { class: 'note' }, 'The alarm rings from the iPhone Clock app, so it works even when Worktime is closed. When you start or pause, Worktime briefly opens Shortcuts to set or clear it; swipe or tap “◀ Worktime” to come back.'),
        shortcutSteps()),
      store.openSession()
        ? h('p', { class: 'row note' }, 'Pause first to test the alarm: a test would replace your goal alarm.')
        : h('button', { class: 'row row-action', onclick: testAlarm }, 'Test alarm (rings in 1 minute)')),

    h('h2', { class: 'group-title' }, 'Messages'),
    h('div', { class: 'segmented' },
      [['random', 'Random'], ['fixed', 'Always the same']].map(([v, label]) =>
        h('button', { 'aria-selected': String(s.messageMode === v), onclick: () => update({
          messageMode: v,
          fixedMessageId: v === 'fixed' ? (s.fixedMessageId ?? s.messages[0]?.id ?? null) : s.fixedMessageId,
        }) }, label))),
    h('p', { class: 'note' }, fixed ? 'Pick the one message to show.' : 'Ticked messages are picked at random.'),
    s.messages.length ? h('ul', { class: 'group msg-list' }, messageRows) : h('p', { class: 'empty' }, `No messages. The alarm will say “${FALLBACK_MESSAGE}”.`),
    h('button', { class: 'btn btn-soft', onclick: addMsg }, 'Add a message'),

    h('h2', { class: 'group-title' }, 'Backup'),
    h('p', { class: 'note' }, 'Your hours live only on this phone. Save a backup now and then, for example to Files or iCloud Drive.'),
    h('div', { class: 'detail-actions' },
      h('button', { class: 'btn btn-soft', onclick: exportData }, 'Save backup'),
      h('button', { class: 'btn btn-soft', onclick: () => fileInput.click() }, 'Restore backup')),
    fileInput,
    notice.text ? h('p', { class: notice.error ? 'field-error' : 'note', role: 'status' }, notice.text) : null,
  ].filter(Boolean));
}
