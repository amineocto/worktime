// Funny goal-reached messages and how one is picked.
export const DEFAULT_MESSAGES = [
  'Laptop down, hands up, step away from the keyboard.',
  "You've worked enough to deserve a croissant.",
  'Goal reached. Your chair would like a break from you.',
  'Achievement unlocked: Professional Human. Go home.',
  "The office called. It's tired of you.",
  'Your to-do list will still be there tomorrow. Promise.',
  'Shift complete. Respawning at home in 3… 2… 1…',
  'Stop working. That is an order from your couch.',
  "Congratulations, you've been productive. Now be lazy.",
  'Ctrl + S your brain and log off.',
  'Even your coffee has clocked out.',
  'Hours done! Go touch some grass. 🌱',
].map((text, i) => ({ id: `m${i + 1}`, text, enabled: true }));

export const FALLBACK_MESSAGE = 'Goal reached! 🎉';

export function pickMessage(settings, random = Math.random) {
  if (settings.messageMode === 'fixed') {
    const fixed = settings.messages.find((m) => m.id === settings.fixedMessageId);
    if (fixed) return fixed.text;
  }
  const enabled = settings.messages.filter((m) => m.enabled);
  if (!enabled.length) return FALLBACK_MESSAGE;
  return enabled[Math.min(enabled.length - 1, Math.floor(random() * enabled.length))].text;
}
