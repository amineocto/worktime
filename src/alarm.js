// Talks to the "Worktime Alarm" iPhone Shortcut, which sets or clears a Clock alarm.
import { finishTime, formatClock } from './time.js';
import { pickMessage } from './messages.js';

export const SHORTCUT_NAME = 'Worktime Alarm';
export const LABEL_PREFIX = 'Worktime: ';

export const shortcutURL = (input) =>
  `shortcuts://run-shortcut?name=${encodeURIComponent(SHORTCUT_NAME)}&input=text&text=${encodeURIComponent(input)}`;

// Rounded up to the next whole minute so the alarm never rings before the goal.
export const setInput = (finishTs, message) =>
  `set|${formatClock(Math.ceil(finishTs / 60_000) * 60_000)}|${LABEL_PREFIX}${message.replaceAll('|', '/')}`;

const NONE = { kind: 'none' };
const CLEAR = { kind: 'clear', input: 'clear' };

export function alarmActionAfter(event, day, now, settings, random = Math.random) {
  const running = day.sessions.some((s) => s.end == null);
  if (event === 'disable') return running ? CLEAR : NONE; // switch turned off mid-session
  if (!settings.alarmEnabled) return NONE;
  if (event === 'pause') return CLEAR;
  if (!running) return NONE;
  const finish = finishTime(day, now);
  if (finish == null) return event === 'edit' ? CLEAR : NONE;
  return { kind: 'set', input: setInput(finish, pickMessage(settings, random)) };
}
