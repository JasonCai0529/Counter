/**
 * Calendar dates as `YYYY-MM-DD` strings.
 *
 * Period membership is decided on the calendar date an entry was recorded on
 * (its stored `local_date`), never on millisecond ranges. Arithmetic therefore
 * happens on plain year/month/day values through `Date.UTC`, which has no
 * daylight-saving transitions — a day is always exactly one step, and an
 * entry's day never moves when the device later changes time zone.
 */

export type CalendarDate = string;

export type YMD = { y: number; m: number; d: number };

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

const pad2 = (n: number) => String(n).padStart(2, '0');

export function formatYMD({ y, m, d }: YMD): CalendarDate {
  return `${String(y).padStart(4, '0')}-${pad2(m)}-${pad2(d)}`;
}

export function isCalendarDate(value: unknown): value is CalendarDate {
  if (typeof value !== 'string') return false;
  const match = DATE_RE.exec(value);
  if (!match) return false;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  return m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);
}

export function parseYMD(date: CalendarDate): YMD {
  const match = DATE_RE.exec(date);
  if (!match) throw new Error(`Invalid calendar date: ${date}`);
  return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
}

export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** The local calendar date containing the instant `ms` (device time zone). */
export function localDateOf(ms: number): CalendarDate {
  const d = new Date(ms);
  return formatYMD({ y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() });
}

/** Minutes east of UTC at instant `ms` (e.g. +60 for CET, -300 for EST). */
export function timezoneOffsetMinutesAt(ms: number): number {
  const offset = -new Date(ms).getTimezoneOffset();
  return offset === 0 ? 0 : offset; // normalise -0
}

/** Local midnight at the start of `date`, in the device's current zone. */
export function startOfLocalDate(date: CalendarDate): number {
  const { y, m, d } = parseYMD(date);
  return new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
}

function toUtcDays(date: CalendarDate): number {
  const { y, m, d } = parseYMD(date);
  return Math.round(Date.UTC(y, m - 1, d) / MS_PER_DAY);
}

function fromUtcDays(days: number): CalendarDate {
  const t = new Date(days * MS_PER_DAY);
  return formatYMD({ y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() });
}

export function addDays(date: CalendarDate, n: number): CalendarDate {
  return fromUtcDays(toUtcDays(date) + n);
}

/** Whole calendar days from `a` to `b` (positive when b is later). */
export function daysBetween(a: CalendarDate, b: CalendarDate): number {
  return toUtcDays(b) - toUtcDays(a);
}

/**
 * The anchor's day-of-month, `n` months later, clamped to the length of the
 * target month: an anchor on the 31st lands on Feb 28/29, never in March.
 */
export function addMonthsClamped(anchor: CalendarDate, n: number): CalendarDate {
  const { y, m, d } = parseYMD(anchor);
  const zeroBased = m - 1 + n;
  const year = y + Math.floor(zeroBased / 12);
  const month = (((zeroBased % 12) + 12) % 12) + 1;
  return formatYMD({ y: year, m: month, d: Math.min(d, daysInMonth(year, month)) });
}

export function compareDates(a: CalendarDate, b: CalendarDate): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function minDate(a: CalendarDate, b: CalendarDate): CalendarDate {
  return a < b ? a : b;
}

export function maxDate(a: CalendarDate, b: CalendarDate): CalendarDate {
  return a > b ? a : b;
}
