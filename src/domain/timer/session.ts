import { addDays, type CalendarDate, localDateOf, startOfLocalDate } from '../period/calendarDate';

/** A stop sooner than this after the start is a slip of the finger: nothing is recorded. */
export const MIN_SESSION_MS = 1000;

/** One day's share of a timer session, as it becomes an entry. */
export type SessionPart = {
  localDate: CalendarDate;
  /** Whole seconds, expressed in minutes (the time Counter's unit). */
  minutes: number;
  /** When this share ended: the stop, or the last moment of its day. */
  loggedAt: number;
};

/** Whole seconds between two instants, in minutes. */
export function minutesBetween(startMs: number, endMs: number): number {
  return Math.max(0, Math.round((endMs - startMs) / 1000)) / 60;
}

/**
 * A session split at each local midnight it crosses, so every day keeps
 * exactly the time spent on it (a 23:30–00:45 session gives 30 min to the
 * first day and 45 min to the second). Shares shorter than a second are
 * dropped: entries are always above zero.
 */
export function splitSession(startMs: number, endMs: number): SessionPart[] {
  const parts: SessionPart[] = [];
  let s = startMs;
  while (s < endMs) {
    const day = localDateOf(s);
    const midnight = startOfLocalDate(addDays(day, 1));
    const e = Math.min(endMs, midnight);
    const minutes = minutesBetween(s, e);
    if (minutes > 0) parts.push({ localDate: day, minutes, loggedAt: e === midnight ? e - 1 : e });
    s = e;
  }
  return parts;
}

/** The running session's minutes that fall inside a period starting at `windowStartMs`. */
export function liveMinutes(startMs: number, nowMs: number, windowStartMs: number): number {
  return minutesBetween(Math.max(startMs, windowStartMs), Math.max(nowMs, startMs));
}
