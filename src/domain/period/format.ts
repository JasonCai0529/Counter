import type { CounterPeriod } from '../counter/types';
import { addDays, type CalendarDate, parseYMD, startOfLocalDate } from './calendarDate';
import type { PeriodWindow } from './periods';

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const MONTHS_LONG =
  'January February March April May June July August September October November December'.split(
    ' ',
  );
const WEEKDAYS = 'Sun Mon Tue Wed Thu Fri Sat'.split(' ');

export const PERIOD_LABEL: Record<CounterPeriod, string> = {
  daily: 'Daily',
  weekly: 'Weekly',
  monthly: 'Monthly',
  lifetime: 'Lifetime',
};

/** How the current window is named in a sentence. */
export const PERIOD_THIS: Record<CounterPeriod, string> = {
  daily: 'Today',
  weekly: 'This week',
  monthly: 'This month',
  lifetime: 'All time',
};

/** For a Counter you just complete (D-041): how often it comes around. */
export const REPEAT_LABEL: Record<CounterPeriod, string> = {
  daily: 'Every day',
  weekly: 'Every week',
  monthly: 'Every month',
  lifetime: 'Just once',
};

export const REPEAT_DESCRIPTION: Record<CounterPeriod, string> = {
  daily: 'Complete it once a day. It opens again at midnight.',
  weekly: 'Once in each seven days, starting today.',
  monthly: 'Once a month, starting today.',
  lifetime: 'One time. Done is done.',
};

export const PERIOD_DESCRIPTION: Record<CounterPeriod, string> = {
  daily: 'Starts fresh each day at midnight.',
  weekly: 'Seven days from today, then the next seven.',
  monthly: 'A month from today, then the next month.',
  lifetime: 'Never resets. Everything adds up.',
};

export function monthShort(m: number): string {
  return MONTHS[(m - 1 + 12) % 12] ?? '';
}

export function monthLong(m: number): string {
  return MONTHS_LONG[(m - 1 + 12) % 12] ?? '';
}

export function weekdayShort(date: CalendarDate): string {
  const { y, m, d } = parseYMD(date);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] ?? '';
}

/** "Sep 23" */
export function shortDate(date: CalendarDate): string {
  const { m, d } = parseYMD(date);
  return `${monthShort(m)} ${d}`;
}

/** "Sep 23, 2026" */
export function mediumDate(date: CalendarDate): string {
  const { y, m, d } = parseYMD(date);
  return `${monthShort(m)} ${d}, ${y}`;
}

/** "Tuesday, Sep 23" style heading used for entry groups. */
export function dayHeading(date: CalendarDate, today: CalendarDate): string {
  if (date === today) return 'Today';
  if (date === addDays(today, -1)) return 'Yesterday';
  const { y, m, d } = parseYMD(date);
  const ty = parseYMD(today).y;
  const base = `${weekdayShort(date)}, ${monthShort(m)} ${d}`;
  return y === ty ? base : `${base}, ${y}`;
}

const WEEKDAYS_LONG = 'Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' ');

/** "Sunday". */
export function weekdayLong(date: CalendarDate): string {
  const { y, m, d } = parseYMD(date);
  return WEEKDAYS_LONG[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] ?? '';
}

/**
 * An earlier day drawn as a calendar page: the month for the page's band
 * (with the year when it isn't this year), the day number, and the line
 * beside it ("Today", "Yesterday", or the weekday in full).
 */
export function calendarLeaf(
  date: CalendarDate,
  today: CalendarDate,
): { month: string; day: string; title: string; spoken: string } {
  const { y, m, d } = parseYMD(date);
  const sameYear = y === parseYMD(today).y;
  const weekday = WEEKDAYS_LONG[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] ?? '';
  const month = sameYear ? monthShort(m) : `${monthShort(m)} ’${String(y % 100).padStart(2, '0')}`;
  const title = date === today ? 'Today' : date === addDays(today, -1) ? 'Yesterday' : weekday;
  const spoken = `${title === weekday ? '' : `${title}, `}${weekday}, ${monthLong(m)} ${d}${sameYear ? '' : `, ${y}`}`;
  return { month: month.toUpperCase(), day: String(d), title, spoken };
}

/**
 * A period drawn as a calendar page: a day is its own page; a week or a
 * (creation-anchored) month is the page it started on, titled with its
 * range. Lifetime has no page.
 */
export function periodLeaf(
  window: PeriodWindow,
  today: CalendarDate,
): { band: string; body: string; title: string; spoken: string } | null {
  if (window.end == null) return null;
  const leaf = calendarLeaf(window.start, today);
  if (window.period === 'daily') {
    return { band: leaf.month, body: leaf.day, title: leaf.title, spoken: leaf.spoken };
  }
  const range = windowRange(window);
  const current = today >= window.start && today < window.end;
  const title = current ? `This ${window.period === 'weekly' ? 'week' : 'month'}` : range;
  return {
    band: leaf.month,
    body: leaf.day,
    title,
    spoken: current ? `${title}, ${range}` : range,
  };
}

/**
 * The calendar page the CEREMONY tears off (D-052), shaped by the period the
 * target belongs to, so a weekly, monthly or lifetime Counter isn't shown a
 * single day: a day is its date; a week its days ("22–28", the band naming
 * the month or both months); a creation-anchored month its month ("Dec", or
 * "Dec 5" when it starts mid-month); lifetime has no dates, so its page is
 * the goal itself. `done` captions the page underneath.
 */
export function ceremonyLeaf(
  window: PeriodWindow,
  goal: string,
): { band: string; big: string; sub: string; done: string } {
  if (window.end == null) return { band: 'GOAL', big: goal, sub: 'All time', done: 'Goal reached' };
  const first = parseYMD(window.start);
  const lastDay = addDays(window.end, -1);
  const last = parseYMD(lastDay);
  // Short, without years: the page only ever shows the current period.
  const span =
    first.m === last.m
      ? `${shortDate(window.start)} – ${last.d}`
      : `${shortDate(window.start)} – ${shortDate(lastDay)}`;
  if (window.period === 'daily') {
    return {
      band: monthShort(first.m).toUpperCase(),
      big: String(first.d),
      sub: WEEKDAYS_LONG[new Date(Date.UTC(first.y, first.m - 1, first.d)).getUTCDay()] ?? '',
      done: `${weekdayShort(window.start)}, ${shortDate(window.start)}`,
    };
  }
  if (window.period === 'weekly') {
    const months =
      first.m === last.m ? monthShort(first.m) : `${monthShort(first.m)} – ${monthShort(last.m)}`;
    return {
      band: months.toUpperCase(),
      big: `${first.d}–${last.d}`,
      sub: 'This week',
      done: span,
    };
  }
  return {
    band: String(first.y),
    big: first.d === 1 ? monthShort(first.m) : shortDate(window.start),
    sub: first.d === 1 ? 'This month' : `to ${shortDate(lastDay)}`,
    done: span,
  };
}

/** A day inside a sentence: "today", "yesterday" or "on Tue, Sep 23". */
export function dayPhrase(date: CalendarDate, today: CalendarDate): string {
  const h = dayHeading(date, today);
  return date === today || date === addDays(today, -1) ? h.toLowerCase() : `on ${h}`;
}

/** A task's run, first and last day included: "Dec 27 – Jan 2" (D-051). */
export function runRange(start: CalendarDate, last: CalendarDate): string {
  return windowRange({ period: 'daily', index: 0, start, end: addDays(last, 1) });
}

/** "Sep 23" for one day, "Sep 23 – 29" within a month, "Sep 30 – Oct 6" across. */
export function windowRange(window: PeriodWindow): string {
  if (window.end == null) return `Since ${mediumDate(window.start)}`;
  const last = addDays(window.end, -1);
  if (last === window.start) return shortDate(window.start);
  const a = parseYMD(window.start);
  const b = parseYMD(last);
  if (a.y !== b.y) return `${mediumDate(window.start)} – ${mediumDate(last)}`;
  if (a.m === b.m) return `${monthShort(a.m)} ${a.d} – ${b.d}`;
  return `${shortDate(window.start)} – ${shortDate(last)}`;
}

/** How long the current window has left, in the largest sensible unit. */
export function timeLeft(window: PeriodWindow, nowMs: number): string | null {
  if (window.end == null) return null;
  const ms = startOfLocalDate(window.end) - nowMs;
  if (ms <= 0) return 'ending now';
  const hours = ms / 3_600_000;
  if (hours < 1) {
    const mins = Math.max(1, Math.round(ms / 60_000));
    return `${mins} min left`;
  }
  if (hours < 24) {
    const h = Math.round(hours);
    return `${h} hour${h === 1 ? '' : 's'} left`;
  }
  const days = Math.ceil(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} left`;
}

/** Two-line labels for a mini-ring cell: cadence name on top, date beneath. */
export function stripLabels(window: PeriodWindow): [string, string] {
  const { y, m, d } = parseYMD(window.start);
  switch (window.period) {
    case 'daily':
      return [weekdayShort(window.start).charAt(0), String(d)];
    case 'weekly':
      return [monthShort(m), String(d)];
    case 'monthly':
      return [monthShort(m), String(y % 100).padStart(2, '0')];
    case 'lifetime':
      return [monthShort(m), String(d)];
  }
}

/** Sentence-case noun for one period: "day", "week", "month". */
export function periodNoun(period: CounterPeriod): string {
  switch (period) {
    case 'daily':
      return 'day';
    case 'weekly':
      return 'week';
    case 'monthly':
      return 'month';
    case 'lifetime':
      return 'all time';
  }
}
