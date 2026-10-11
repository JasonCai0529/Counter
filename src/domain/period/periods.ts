import type { CounterPeriod } from '../counter/types';
import {
  addDays,
  addMonthsClamped,
  type CalendarDate,
  daysBetween,
  parseYMD,
} from './calendarDate';

/**
 * A derived period window: dates in [start, end) belong to it. `end` is null
 * only for Lifetime, which never resets.
 *
 * - Daily: one local calendar day.
 * - Weekly: seven-day blocks anchored to the Counter's creation date.
 * - Monthly: the anchor's day-of-month, clamped in short months.
 * - Lifetime: everything since creation; index is always 0.
 */
export type PeriodWindow = {
  period: CounterPeriod;
  index: number;
  start: CalendarDate;
  end: CalendarDate | null;
};

export function isRepeating(period: CounterPeriod): period is Exclude<CounterPeriod, 'lifetime'> {
  return period !== 'lifetime';
}

/** Which period `date` falls in. May be negative for dates before the anchor. */
export function periodIndexFor(
  period: CounterPeriod,
  anchor: CalendarDate,
  date: CalendarDate,
): number {
  switch (period) {
    case 'daily':
      return daysBetween(anchor, date);
    case 'weekly':
      return Math.floor(daysBetween(anchor, date) / 7);
    case 'monthly': {
      const a = parseYMD(anchor);
      const d = parseYMD(date);
      let index = (d.y - a.y) * 12 + (d.m - a.m);
      // Month arithmetic ignores the day; step back when `date` is before this
      // month's (clamped) boundary.
      if (date < addMonthsClamped(anchor, index)) index -= 1;
      return index;
    }
    case 'lifetime':
      return 0;
  }
}

export function periodBounds(
  period: CounterPeriod,
  anchor: CalendarDate,
  index: number,
): PeriodWindow {
  switch (period) {
    case 'daily':
      return { period, index, start: addDays(anchor, index), end: addDays(anchor, index + 1) };
    case 'weekly':
      return {
        period,
        index,
        start: addDays(anchor, index * 7),
        end: addDays(anchor, (index + 1) * 7),
      };
    case 'monthly':
      return {
        period,
        index,
        start: addMonthsClamped(anchor, index),
        end: addMonthsClamped(anchor, index + 1),
      };
    case 'lifetime':
      return { period, index: 0, start: anchor, end: null };
  }
}

export function periodContaining(
  period: CounterPeriod,
  anchor: CalendarDate,
  date: CalendarDate,
): PeriodWindow {
  return periodBounds(period, anchor, periodIndexFor(period, anchor, date));
}

export function dateInWindow(window: PeriodWindow, date: CalendarDate): boolean {
  return date >= window.start && (window.end == null || date < window.end);
}

/** Last calendar date inside a repeating window (inclusive). */
export function lastDateOf(window: PeriodWindow): CalendarDate | null {
  return window.end == null ? null : addDays(window.end, -1);
}

/**
 * The `count` most recent windows ending with the one containing `today`,
 * oldest first, never earlier than period #0.
 */
export function recentWindows(
  period: CounterPeriod,
  anchor: CalendarDate,
  today: CalendarDate,
  count: number,
): PeriodWindow[] {
  if (!isRepeating(period)) return [periodBounds(period, anchor, 0)];
  const current = periodIndexFor(period, anchor, today);
  const first = Math.max(0, current - count + 1);
  const out: PeriodWindow[] = [];
  for (let i = first; i <= current; i++) out.push(periodBounds(period, anchor, i));
  return out;
}

/**
 * A period is addressed in routes by its start date. Returns null when the
 * key is not the start of a period of this Counter.
 */
export function windowFromKey(
  period: CounterPeriod,
  anchor: CalendarDate,
  key: string,
): PeriodWindow | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
  const w = periodContaining(period, anchor, key);
  return w.start === key ? w : null;
}
