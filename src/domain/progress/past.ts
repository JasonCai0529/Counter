import type { Counter } from '../counter/types';
import { addDays, type CalendarDate } from '../period/calendarDate';
import { periodContaining } from '../period/periods';

/** The days an earlier-period entry may land on, inclusive. */
export type DayRange = { first: CalendarDate; last: CalendarDate };

/**
 * Logging for an earlier day (D-036) reaches from the Counter's creation day
 * to the day before its current period: the current period belongs to the
 * Add button. Null when there is no such day yet, for lifetime Counters
 * (they only have a current period) and for Counters that aren't active.
 */
export function pastLoggableRange(
  counter: Pick<Counter, 'period' | 'anchorDate' | 'status'>,
  today: CalendarDate,
): DayRange | null {
  if (counter.status !== 'active' || counter.period === 'lifetime') return null;
  const current = periodContaining(counter.period, counter.anchorDate, today);
  const last = addDays(current.start, -1);
  return last < counter.anchorDate ? null : { first: counter.anchorDate, last };
}

export function clampDay(day: CalendarDate, range: DayRange): CalendarDate {
  return day < range.first ? range.first : day > range.last ? range.last : day;
}
