import { type CalendarDate, parseYMD } from '../period/calendarDate';
import type { PeriodWindow } from '../period/periods';

/**
 * One row of SQL aggregation: the entries recorded in one local hour of one
 * day. Fine enough to say when progress happens, compact enough for years
 * of history.
 */
export type HourAggregate = {
  date: CalendarDate;
  /** Local hour the entries were logged in, 0–23. */
  hour: number;
  sum: number;
  /** The largest single entry. */
  best: number;
  count: number;
  /** Entries that reached the target on their own (0 without a target). */
  hits: number;
};

/** Parts of the day, in order. `night` wraps past midnight. */
export type DayPart = 'early' | 'morning' | 'afternoon' | 'evening' | 'night';

/** The local hour each part of the day starts at. */
export const DAY_PART_STARTS: Record<DayPart, number> = {
  early: 5,
  morning: 8,
  afternoon: 12,
  evening: 17,
  night: 21,
};

export function dayPartOf(hour: number): DayPart {
  if (hour >= DAY_PART_STARTS.night || hour < DAY_PART_STARTS.early) return 'night';
  if (hour >= DAY_PART_STARTS.evening) return 'evening';
  if (hour >= DAY_PART_STARTS.afternoon) return 'afternoon';
  if (hour >= DAY_PART_STARTS.morning) return 'morning';
  return 'early';
}

/** "When you do it" waits for this many active days, so one week isn't a pattern. */
export const RHYTHM_MIN_DAYS = 5;

/** The weekday or part of the day that stands out, with how many active days fell in it. */
export type Standout<K> = { key: K; days: number } | null;

/** How many active days "by day" lists. */
export const RECENT_DAYS = 7;

/** One day's entries: how many, what they add up to, and the largest. */
export type DayEntries = { date: CalendarDate; entries: number; sum: number; best: number };

export type InsightsReadModel = {
  entries: number;
  /** Everything recorded added up, even for one-go Counters. */
  sum: number;
  /** Per entry: an attempt, a session or an amount. */
  average: number;
  /** The largest single entry and the first day it was recorded. */
  largest: { value: number; date: CalendarDate } | null;
  activeDays: number;
  perActiveDay: number;
  entriesPerActiveDay: number;
  /** The day with the most recorded, the first if several tie. */
  busiestDay: { total: number; date: CalendarDate } | null;
  /** Entries in the current period. */
  current: { entries: number; sum: number };
  /** Entries recorded today, whatever the period. */
  today: { entries: number; sum: number };
  /** The latest active days, newest first, at most RECENT_DAYS. */
  recentDays: DayEntries[];
  /** Entries that reached the target on their own; null without a target. */
  reachedTarget: number | null;
  /** One-go progress: the first day's best, then each day that beat the best so far. */
  bests: {
    first: number;
    firstDate: CalendarDate;
    beaten: number;
    latestDate: CalendarDate | null;
  } | null;
  /** Null until there are RHYTHM_MIN_DAYS active days. A null standout means a tie. */
  rhythm: { weekday: Standout<number>; dayPart: Standout<DayPart> } | null;
};

function weekdayOf(date: CalendarDate): number {
  const { y, m, d } = parseYMD(date);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** The key with the most days; null when nothing stands out (no data or a tie at the top). */
function standout<K>(counts: Map<K, number>): Standout<K> {
  let top: Standout<K> = null;
  let tied = false;
  for (const [key, days] of counts) {
    if (top == null || days > top.days) {
      top = { key, days };
      tied = false;
    } else if (days === top.days) tied = true;
  }
  return tied ? null : top;
}

function inWindow(date: CalendarDate, window: PeriodWindow): boolean {
  return date >= window.start && (window.end == null || date < window.end);
}

/**
 * What a Counter's individual entries say beyond its totals: attempts and
 * personal bests for one-go Counters, typical entries and busy days for the
 * others, and when progress tends to happen. Rows must be sorted by date.
 */
export function computeInsights(
  rows: readonly HourAggregate[],
  currentWindow: PeriodWindow,
  hasTarget: boolean,
  today: CalendarDate,
): InsightsReadModel {
  let entries = 0;
  let sum = 0;
  let hits = 0;
  let largest: InsightsReadModel['largest'] = null;
  const current = { entries: 0, sum: 0 };
  const days: DayEntries[] = [];
  const weekdays = new Map<number, number>();
  const parts = new Map<DayPart, Set<CalendarDate>>();

  for (const r of rows) {
    entries += r.count;
    sum += r.sum;
    hits += r.hits;
    if (largest == null || r.best > largest.value) largest = { value: r.best, date: r.date };
    if (inWindow(r.date, currentWindow)) {
      current.entries += r.count;
      current.sum += r.sum;
    }
    const last = days[days.length - 1];
    if (last?.date === r.date) {
      last.entries += r.count;
      last.sum += r.sum;
      last.best = Math.max(last.best, r.best);
    } else {
      days.push({ date: r.date, entries: r.count, sum: r.sum, best: r.best });
      const wd = weekdayOf(r.date);
      weekdays.set(wd, (weekdays.get(wd) ?? 0) + 1);
    }
    const part = dayPartOf(r.hour);
    const seen = parts.get(part) ?? new Set<CalendarDate>();
    seen.add(r.date);
    parts.set(part, seen);
  }

  let busiestDay: InsightsReadModel['busiestDay'] = null;
  let bests: InsightsReadModel['bests'] = null;
  let record = 0;
  for (const d of days) {
    if (busiestDay == null || d.sum > busiestDay.total) busiestDay = { total: d.sum, date: d.date };
    if (bests == null) {
      bests = { first: d.best, firstDate: d.date, beaten: 0, latestDate: null };
      record = d.best;
    } else if (d.best > record) {
      bests.beaten += 1;
      bests.latestDate = d.date;
      record = d.best;
    }
  }

  const activeDays = days.length;
  const todays = days.find((d) => d.date === today);
  const partDays = new Map<DayPart, number>();
  for (const [part, dates] of parts) partDays.set(part, dates.size);

  return {
    entries,
    sum,
    average: entries > 0 ? sum / entries : 0,
    largest,
    activeDays,
    perActiveDay: activeDays > 0 ? sum / activeDays : 0,
    entriesPerActiveDay: activeDays > 0 ? entries / activeDays : 0,
    busiestDay,
    current,
    today: { entries: todays?.entries ?? 0, sum: todays?.sum ?? 0 },
    recentDays: days.slice(-RECENT_DAYS).reverse(),
    reachedTarget: hasTarget ? hits : null,
    bests,
    rhythm:
      activeDays >= RHYTHM_MIN_DAYS
        ? { weekday: standout(weekdays), dayPart: standout(partDays) }
        : null,
  };
}
