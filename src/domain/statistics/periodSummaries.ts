import { combineMeasure, type Counter } from '../counter/types';
import { type CalendarDate } from '../period/calendarDate';
import { isRepeating, periodBounds, periodIndexFor, type PeriodWindow } from '../period/periods';

/**
 * One row of SQL aggregation: everything recorded on a calendar day. `total`
 * is the day's measure — its sum, or its best attempt for one-go Counters.
 */
export type DailyAggregate = { date: CalendarDate; total: number; count: number };

export type PeriodSummary = {
  /** Start date; doubles as the route key. */
  key: CalendarDate;
  window: PeriodWindow;
  /** The period's measure: its total, or its best single attempt (one-go). */
  total: number;
  entryCount: number;
  activeDays: number;
  /** Null for targetless Counters: nothing to hit. */
  hit: boolean | null;
  isCurrent: boolean;
};

type Config = Pick<Counter, 'period' | 'anchorDate' | 'target'> & {
  goal?: Counter['goal'];
};

/**
 * Every period from #0 through the one containing `today`, newest first, with
 * zero-progress periods kept (they are shown neutrally). Daily aggregates must
 * be sorted ascending by date. Linear in periods + aggregates.
 */
export function summarizePeriods(
  counter: Config,
  aggregates: readonly DailyAggregate[],
  today: CalendarDate,
): PeriodSummary[] {
  if (!isRepeating(counter.period)) return [];
  const currentIndex = Math.max(0, periodIndexFor(counter.period, counter.anchorDate, today));
  const goal = counter.goal ?? 'total';
  const out: PeriodSummary[] = [];
  let cursor = 0;
  // Entries dated before the anchor (legacy data only) would otherwise vanish;
  // fold them into period #0 rather than lose evidence.
  for (let i = 0; i <= currentIndex; i++) {
    const window = periodBounds(counter.period, counter.anchorDate, i);
    let total = 0;
    let entryCount = 0;
    let activeDays = 0;
    while (cursor < aggregates.length) {
      const agg = aggregates[cursor]!;
      if (window.end != null && agg.date >= window.end) break;
      if (agg.date >= window.start || i === 0) {
        total = combineMeasure(goal, total, agg.total);
        entryCount += agg.count;
        if (agg.count > 0) activeDays += 1;
      }
      cursor++;
    }
    out.push({
      key: window.start,
      window,
      total,
      entryCount,
      activeDays,
      hit: counter.target == null ? null : total >= counter.target,
      isCurrent: i === currentIndex,
    });
  }
  // Anything after the current window (clock went backwards) joins the current one.
  if (cursor < aggregates.length && out.length > 0) {
    const last = out[out.length - 1]!;
    for (; cursor < aggregates.length; cursor++) {
      last.total = combineMeasure(goal, last.total, aggregates[cursor]!.total);
      last.entryCount += aggregates[cursor]!.count;
      last.activeDays += 1;
    }
    last.hit = counter.target == null ? null : last.total >= counter.target;
  }
  return out.reverse();
}
