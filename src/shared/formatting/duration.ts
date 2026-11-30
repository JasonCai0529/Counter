/**
 * Time as people say it: "45s", "25m", "1h 5m", "2h". Seconds only show
 * under a minute; above that, minutes are floored so a running total never
 * claims time that hasn't passed.
 */
export function formatDuration(minutes: number): string {
  const s = Math.max(0, Math.floor(minutes * 60 + 1e-6));
  // Nothing yet reads as "0m"; seconds only show for a session under a minute.
  if (s === 0) return '0m';
  if (s < 60) return `${s}s`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

/** Spoken form for VoiceOver: "1 hour 5 minutes". */
export function speakDuration(minutes: number): string {
  const s = Math.max(0, Math.floor(minutes * 60 + 1e-6));
  if (s < 60) return `${s} ${s === 1 ? 'second' : 'seconds'}`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const hours = h > 0 ? `${h} ${h === 1 ? 'hour' : 'hours'}` : '';
  const mins = m > 0 ? `${m} ${m === 1 ? 'minute' : 'minutes'}` : '';
  return [hours, mins].filter(Boolean).join(' ');
}

/** A running stopwatch: "0:07", "25:07", "1:25:07". */
export function formatStopwatch(seconds: number): string {
  'worklet';
  const t = Math.max(0, Math.floor(seconds));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  const ss = s < 10 ? `0${s}` : `${s}`;
  if (h === 0) return `${m}:${ss}`;
  return `${h}:${m < 10 ? `0${m}` : m}:${ss}`;
}

/** formatDuration for the UI thread (the Counter's animated readout). */
export function formatDurationWorklet(minutes: number): string {
  'worklet';
  const s = Math.max(0, Math.floor(minutes * 60 + 1e-6));
  // Nothing yet reads as "0m"; seconds only show for a session under a minute.
  if (s === 0) return '0m';
  if (s < 60) return `${s}s`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

/** Hours and minutes typed into two fields, as minutes; null when nothing usable. */
export function minutesFromParts(hours: string, minutes: string): number | null {
  const h = hours.trim() === '' ? 0 : Number(hours.trim());
  const m = minutes.trim() === '' ? 0 : Number(minutes.trim());
  if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || m < 0) return null;
  if (!Number.isInteger(h) || !Number.isInteger(m)) return null;
  const total = h * 60 + m;
  return total > 0 ? total : null;
}

/** Minutes back into whole hours and minutes for editing (seconds round to the minute). */
export function partsFromMinutes(total: number): { hours: string; minutes: string } {
  const whole = Math.max(0, Math.round(total));
  const h = Math.floor(whole / 60);
  const m = whole % 60;
  return { hours: h > 0 ? String(h) : '', minutes: h > 0 || m > 0 ? String(m) : '' };
}
