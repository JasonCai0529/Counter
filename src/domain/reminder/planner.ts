import { addDays, type CalendarDate, localDateOf, parseYMD } from '../period/calendarDate';
import { MAX_REMINDERS_PER_DAY, REMINDER_HORIZON_DAYS, REMINDER_ID_PREFIX } from './types';

export type ReminderCandidate = {
  counterId: string;
  title: string;
  /** Only Active Counters with reminders enabled are eligible. */
  active: boolean;
  enabled: boolean;
  timeMinutes: number;
  /** Most recent calendar date with recorded progress, if any. */
  lastProgressDate: CalendarDate | null;
};

export type PlannedReminder = {
  identifier: string;
  date: CalendarDate;
  /** Local wall-clock fire time. */
  fireAt: { y: number; m: number; d: number; hour: number; minute: number };
  fireAtMs: number;
  counterIds: string[];
  title: string;
  body: string;
};

/**
 * Plans the rolling horizon of one-off local notifications (D-024, D-028):
 * - only Active Counters with reminders enabled;
 * - skipped for a day once something was recorded for that Counter that day
 *   (only knowable for today; future days are reconciled as progress happens);
 * - at most one per Counter per day;
 * - same-time reminders aggregate into one notification;
 * - never more than five notifications per day app-wide — overflow groups are
 *   merged into the fifth rather than dropped.
 */
export function planReminders(
  candidates: readonly ReminderCandidate[],
  nowMs: number,
  horizonDays = REMINDER_HORIZON_DAYS,
): PlannedReminder[] {
  const eligible = candidates.filter((c) => c.active && c.enabled);
  if (eligible.length === 0) return [];
  const today = localDateOf(nowMs);
  const out: PlannedReminder[] = [];

  for (let offset = 0; offset < horizonDays; offset++) {
    const date = addDays(today, offset);
    const { y, m, d } = parseYMD(date);
    const groups = new Map<number, ReminderCandidate[]>();
    for (const c of eligible) {
      if (c.lastProgressDate != null && c.lastProgressDate >= date) continue;
      const fireAtMs = new Date(
        y,
        m - 1,
        d,
        Math.floor(c.timeMinutes / 60),
        c.timeMinutes % 60,
      ).getTime();
      if (fireAtMs <= nowMs) continue;
      const list = groups.get(c.timeMinutes) ?? [];
      list.push(c);
      groups.set(c.timeMinutes, list);
    }
    const ordered = [...groups.entries()].sort((a, b) => a[0] - b[0]);
    if (ordered.length > MAX_REMINDERS_PER_DAY) {
      const keep = ordered.slice(0, MAX_REMINDERS_PER_DAY - 1);
      const rest = ordered.slice(MAX_REMINDERS_PER_DAY - 1);
      const merged: [number, ReminderCandidate[]] = [rest[0]![0], rest.flatMap(([, cs]) => cs)];
      ordered.splice(0, ordered.length, ...keep, merged);
    }
    for (const [minutes, group] of ordered) {
      const hour = Math.floor(minutes / 60);
      const minute = minutes % 60;
      const sorted = [...group].sort((a, b) => a.title.localeCompare(b.title));
      const { title, body } = reminderCopy(sorted.map((c) => c.title));
      out.push({
        identifier: `${REMINDER_ID_PREFIX}${date}:${String(minutes).padStart(4, '0')}`,
        date,
        fireAt: { y, m, d, hour, minute },
        fireAtMs: new Date(y, m - 1, d, hour, minute).getTime(),
        counterIds: sorted.map((c) => c.counterId),
        title,
        body,
      });
    }
  }
  return out;
}

/** Neutral, supportive copy. Never streak-threatening (docs/02). */
export function reminderCopy(titles: readonly string[]): { title: string; body: string } {
  if (titles.length === 1) {
    return {
      title: titles[0]!,
      body: 'Nothing recorded yet today. If you get to it, it’ll count.',
    };
  }
  const list =
    titles.length === 2
      ? `${titles[0]} and ${titles[1]}`
      : titles.length <= 4
        ? `${titles.slice(0, -1).join(', ')} and ${titles[titles.length - 1]}`
        : `${titles.slice(0, 3).join(', ')} and ${titles.length - 3} more`;
  return {
    title: 'Counter',
    body: `Nothing recorded yet today for ${list}. If you get to them, they’ll count.`,
  };
}
