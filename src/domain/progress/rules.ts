import { VALUE_MAX, parseUserNumber, type ValidationResult } from '../counter/validation';
import { addDays, type CalendarDate, localDateOf, startOfLocalDate } from '../period/calendarDate';

export const NOTE_MAX = 160;
/** Clock skew tolerated before a timestamp counts as "in the future". */
export const FUTURE_TOLERANCE_MS = 5 * 60_000;

/**
 * The authoritative CEREMONY rule (docs/02): fire on the crossing, never while
 * merely above target. Targetless Counters never cross.
 */
export function isTargetCrossing(before: number, after: number, target: number | null): boolean {
  return target != null && target > 0 && before < target && after >= target;
}

/**
 * Fraction toward target for visuals; null for targetless Counters (never 0).
 * In-one-go Counters are all or nothing: 0 until an attempt reaches the
 * target, then 1 — a near miss is not partial progress toward it.
 */
export function progressFraction(
  total: number,
  target: number | null,
  goal: 'total' | 'single' = 'total',
): number | null {
  if (target == null || target <= 0) return null;
  if (goal === 'single') return total >= target ? 1 : 0;
  return Math.max(0, total / target);
}

export function normalizeNote(raw: string | null | undefined): ValidationResult<string | null> {
  if (raw == null) return { ok: true, value: null };
  const note = raw.trim();
  if (note.length === 0) return { ok: true, value: null };
  if (note.length > NOTE_MAX) {
    return { ok: false, error: `Notes are limited to ${NOTE_MAX} characters.` };
  }
  return { ok: true, value: note };
}

export function parseAmount(raw: string): ValidationResult<number> {
  const n = parseUserNumber(raw);
  if (n == null) return { ok: false, error: 'Enter a number.' };
  return validateValue(n);
}

export function validateValue(n: number): ValidationResult<number> {
  if (!Number.isFinite(n) || n <= 0) return { ok: false, error: 'Progress must be above zero.' };
  if (n > VALUE_MAX) return { ok: false, error: 'That amount is larger than Counter supports.' };
  return { ok: true, value: n };
}

/**
 * Retrospective logging accepts any moment from the start of the Counter's
 * creation day up to "now" (plus a little clock tolerance). Entries before the
 * anchor would fall before the first anchored period.
 */
export function validateLoggedAt(
  loggedAt: number,
  nowMs: number,
  anchorDate: CalendarDate,
): ValidationResult<number> {
  if (!Number.isFinite(loggedAt)) return { ok: false, error: 'Choose a valid date and time.' };
  if (loggedAt > nowMs + FUTURE_TOLERANCE_MS) {
    return { ok: false, error: 'Progress can’t be logged in the future.' };
  }
  if (loggedAt < startOfLocalDate(anchorDate)) {
    return { ok: false, error: 'Progress can’t be logged before this Counter was created.' };
  }
  return { ok: true, value: Math.min(loggedAt, nowMs) };
}

/** Earliest moment the retrospective picker should offer. */
export function earliestLoggableMs(anchorDate: CalendarDate): number {
  return startOfLocalDate(anchorDate);
}

export function isToday(date: CalendarDate, nowMs: number): boolean {
  return date === localDateOf(nowMs);
}

export function yesterdayOf(date: CalendarDate): CalendarDate {
  return addDays(date, -1);
}
