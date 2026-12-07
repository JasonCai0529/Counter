import {
  combineMeasure,
  type Counter,
  type CounterGoal,
  type CounterMode,
  isCheck,
} from '../../domain/counter/types';
import {
  type CalendarDate,
  isCalendarDate,
  localDateOf,
  parseYMD,
  timezoneOffsetMinutesAt,
} from '../../domain/period/calendarDate';
import { periodContaining, type PeriodWindow } from '../../domain/period/periods';
import { newId } from '../../domain/progress/ids';
import {
  isTargetCrossing,
  normalizeNote,
  validateLoggedAt,
  validateValue,
} from '../../domain/progress/rules';
import type { DeleteOutcome, RecordOutcome } from '../../domain/progress/types';
import { AppError } from '../../shared/errors/AppError';
import type { SqlExecutor } from '../database/types';
import { type AppDatabase, writeTransaction } from '../database/writeQueue';
import { measureAggregate } from '../mappers';
import { loadCounter } from './counterRepository';

export type RecordInput = {
  counterId: string;
  /** Ignored for Tap Counters, which always record exactly 1. */
  value: number;
  note?: string | null;
  /** Retrospective moment (Amount only). Defaults to `now`. */
  loggedAt?: number;
};

/** A period's measure: its total, or its best single attempt for one-go Counters. */
export async function windowTotal(
  tx: SqlExecutor,
  counterId: string,
  w: PeriodWindow,
  goal: CounterGoal = 'total',
): Promise<number> {
  const agg = measureAggregate(goal);
  const row =
    w.end == null
      ? await tx.get<{ t: number | null }>(
          `SELECT ${agg}(value) AS t FROM entries WHERE counter_id = ?`,
          [counterId],
        )
      : await tx.get<{ t: number | null }>(
          `SELECT ${agg}(value) AS t FROM entries WHERE counter_id = ? AND local_date >= ? AND local_date < ?`,
          [counterId, w.start, w.end],
        );
  return row?.t ?? 0;
}

/**
 * A check Counter's period is complete once (D-041): a second completion in
 * the same period would only make "done" read "2 of 1".
 */
function assertNotDone(counter: Counter, periodTotal: number) {
  if (!isCheck(counter)) return;
  if (periodTotal > 0) {
    throw new AppError('validation', {
      userMessage:
        counter.period === 'lifetime'
          ? 'This is already done.'
          : 'That’s already done for this period.',
    });
  }
}

function normalizeInput(mode: CounterMode, input: RecordInput, now: number, anchorDate: string) {
  if (mode === 'tap') return { value: 1, note: null, loggedAt: now };
  const value = validateValue(input.value);
  if (!value.ok) throw new AppError('validation', { userMessage: value.error });
  const note = normalizeNote(input.note);
  if (!note.ok) throw new AppError('validation', { userMessage: note.error });
  const loggedAt = validateLoggedAt(input.loggedAt ?? now, now, anchorDate);
  if (!loggedAt.ok) throw new AppError('validation', { userMessage: loggedAt.error });
  return { value: value.value, note: note.value, loggedAt: loggedAt.value };
}

/**
 * The progress transaction (docs/05): read before → insert → compute after →
 * decide crossing → commit. Crossing truth lives here, not in the UI's
 * prediction. CEREMONY is only due for a crossing in the current period; a
 * retrospective entry into an earlier period updates that period quietly.
 */
export function recordProgress(
  db: AppDatabase,
  input: RecordInput,
  now = Date.now(),
): Promise<RecordOutcome> {
  return writeTransaction(db, async (tx) => {
    const counter = await loadCounter(tx, input.counterId);
    if (counter.status !== 'active') throw new AppError('counter_inactive');
    const { value, note, loggedAt } = normalizeInput(counter.mode, input, now, counter.anchorDate);

    const localDate = localDateOf(loggedAt);
    const entryWindow = periodContaining(counter.period, counter.anchorDate, localDate);
    const currentWindow = periodContaining(counter.period, counter.anchorDate, localDateOf(now));
    const inCurrentPeriod = entryWindow.start === currentWindow.start;

    const before = await windowTotal(tx, counter.id, entryWindow, counter.goal);
    assertNotDone(counter, before);
    const entryId = newId();
    await tx.run(
      `INSERT INTO entries (id, counter_id, value, note, logged_at, local_date, timezone_offset_minutes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        entryId,
        counter.id,
        value,
        note,
        loggedAt,
        localDate,
        timezoneOffsetMinutesAt(loggedAt),
        now,
      ],
    );
    // One-go: a shorter attempt never adds to a longer one.
    const after = combineMeasure(counter.goal, before, value);
    return {
      entryId,
      counterId: counter.id,
      value,
      before,
      after,
      ceremony: inCurrentPeriod && isTargetCrossing(before, after, counter.target),
      inCurrentPeriod,
      localDate,
    };
  });
}

/**
 * Undo and historical correction both delete the real row (D-015). Deleting
 * an entry that is already gone resolves to null, so a double-tapped Undo is
 * harmless. Corrections are allowed for inactive Counters too.
 */
export function deleteEntry(db: AppDatabase, entryId: string): Promise<DeleteOutcome | null> {
  return writeTransaction(db, async (tx) => {
    const row = await tx.get<{ id: string; counter_id: string; value: number; local_date: string }>(
      'SELECT id, counter_id, value, local_date FROM entries WHERE id = ?',
      [entryId],
    );
    if (!row) return null;
    await tx.run('DELETE FROM entries WHERE id = ?', [entryId]);
    return {
      entryId: row.id,
      counterId: row.counter_id,
      value: row.value,
      localDate: row.local_date,
    };
  });
}

/**
 * "Not done after all" for a check Counter (D-041), after Undo has gone:
 * the current period's completion is deleted like any correction (D-015).
 */
export function clearCheck(db: AppDatabase, counterId: string, now = Date.now()): Promise<number> {
  return writeTransaction(db, async (tx) => {
    const counter = await loadCounter(tx, counterId);
    if (!isCheck(counter)) throw new AppError('validation', { detail: 'not a check Counter' });
    const w = periodContaining(counter.period, counter.anchorDate, localDateOf(now));
    const r =
      w.end == null
        ? await tx.run('DELETE FROM entries WHERE counter_id = ?', [counter.id])
        : await tx.run(
            'DELETE FROM entries WHERE counter_id = ? AND local_date >= ? AND local_date < ?',
            [counter.id, w.start, w.end],
          );
    return r.changes;
  });
}

/** Local noon: clear of midnight and of DST changes, so the entry stays on its day. */
function localNoon(date: CalendarDate): number {
  const { y, m, d } = parseYMD(date);
  return new Date(y, m - 1, d, 12).getTime();
}

/** Most taps one past-day entry may stand for (each is its own +1 row). */
export const PAST_TAPS_MAX = 500;

export type PastInput = {
  counterId: string;
  /** The earlier day this progress belongs to. */
  localDate: CalendarDate;
  /** Taps for a Tap Counter (one +1 row each), the amount for an Amount Counter. */
  value: number;
  note?: string | null;
};

export type PastOutcome = {
  counterId: string;
  entryIds: string[];
  localDate: CalendarDate;
  window: PeriodWindow;
  before: number;
  after: number;
};

/**
 * Logging for an earlier period, chosen from the Counter's recent periods.
 * The entry sits at local noon of that day. It never touches the current
 * period — that belongs to the Add button, its MICRO and its CEREMONY — so
 * a past period fills quietly, like any retrospective entry (D-017, D-036).
 */
export function recordPastProgress(
  db: AppDatabase,
  input: PastInput,
  now = Date.now(),
): Promise<PastOutcome> {
  return writeTransaction(db, async (tx) => {
    const counter = await loadCounter(tx, input.counterId);
    if (counter.status !== 'active') throw new AppError('counter_inactive');
    const date = input.localDate;
    if (!isCalendarDate(date)) {
      throw new AppError('validation', { userMessage: 'Choose a valid day.' });
    }
    const window = periodContaining(counter.period, counter.anchorDate, date);
    const current = periodContaining(counter.period, counter.anchorDate, localDateOf(now));
    if (window.start >= current.start) {
      throw new AppError('validation', {
        userMessage: 'Use the Add button for progress right now.',
      });
    }
    const loggedAt = validateLoggedAt(localNoon(date), now, counter.anchorDate);
    if (!loggedAt.ok) throw new AppError('validation', { userMessage: loggedAt.error });

    let rows: { value: number; note: string | null }[];
    if (isCheck(counter)) {
      rows = [{ value: 1, note: null }];
    } else if (counter.mode === 'tap') {
      const n = input.value;
      if (!Number.isInteger(n) || n < 1 || n > PAST_TAPS_MAX) {
        throw new AppError('validation', {
          userMessage: `Enter a whole number of taps from 1 to ${PAST_TAPS_MAX}.`,
        });
      }
      rows = Array.from({ length: n }, () => ({ value: 1, note: null }));
    } else {
      const value = validateValue(input.value);
      if (!value.ok) throw new AppError('validation', { userMessage: value.error });
      const note = normalizeNote(input.note);
      if (!note.ok) throw new AppError('validation', { userMessage: note.error });
      rows = [{ value: value.value, note: note.value }];
    }

    const before = await windowTotal(tx, counter.id, window, counter.goal);
    assertNotDone(counter, before);
    const entryIds: string[] = [];
    for (const row of rows) {
      const id = newId();
      entryIds.push(id);
      await tx.run(
        `INSERT INTO entries (id, counter_id, value, note, logged_at, local_date, timezone_offset_minutes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          counter.id,
          row.value,
          row.note,
          loggedAt.value,
          date,
          timezoneOffsetMinutesAt(loggedAt.value),
          now,
        ],
      );
    }
    const after = await windowTotal(tx, counter.id, window, counter.goal);
    return { counterId: counter.id, entryIds, localDate: date, window, before, after };
  });
}

/** Undo for a past-day entry that may be several +1 rows. Already-gone rows are skipped. */
export function deleteEntries(db: AppDatabase, entryIds: string[]): Promise<number> {
  return writeTransaction(db, async (tx) => {
    let removed = 0;
    for (const id of entryIds) {
      const r = await tx.run('DELETE FROM entries WHERE id = ?', [id]);
      removed += r.changes;
    }
    return removed;
  });
}

export type EntryEdit = {
  entryId: string;
  /** Amount Counters only: a Tap entry is always +1. */
  value?: number;
  note?: string | null;
  /** Move the entry to another day; its clock time comes along. */
  localDate?: CalendarDate;
};

export type EditOutcome = {
  entryId: string;
  counterId: string;
  /** The day the entry was on, and the day it is on now. */
  from: CalendarDate;
  to: CalendarDate;
};

/** The same wall-clock moment on another day. */
function sameClockOn(date: CalendarDate, ms: number): number {
  const { y, m, d } = parseYMD(date);
  const t = new Date(ms);
  return new Date(y, m - 1, d, t.getHours(), t.getMinutes(), t.getSeconds()).getTime();
}

/**
 * Historical correction in place (D-037): an entry's amount, note or day.
 * The change is quiet — no MICRO, no CEREMONY — even when it lands in the
 * current period; totals and linked tasks follow because they are derived.
 * Like deletion, it is allowed for inactive Counters.
 */
export function updateEntry(
  db: AppDatabase,
  edit: EntryEdit,
  now = Date.now(),
): Promise<EditOutcome> {
  return writeTransaction(db, async (tx) => {
    const row = await tx.get<{
      counter_id: string;
      value: number;
      note: string | null;
      logged_at: number;
      local_date: string;
    }>('SELECT counter_id, value, note, logged_at, local_date FROM entries WHERE id = ?', [
      edit.entryId,
    ]);
    if (!row) throw new AppError('entry_not_found');
    const counter = await loadCounter(tx, row.counter_id);

    let value = row.value;
    let note = row.note;
    if (counter.mode === 'amount') {
      if (edit.value !== undefined) {
        const v = validateValue(edit.value);
        if (!v.ok) throw new AppError('validation', { userMessage: v.error });
        value = v.value;
      }
      if (edit.note !== undefined) {
        const n = normalizeNote(edit.note);
        if (!n.ok) throw new AppError('validation', { userMessage: n.error });
        note = n.value;
      }
    }

    let localDate = row.local_date;
    let loggedAt = row.logged_at;
    if (edit.localDate !== undefined && edit.localDate !== row.local_date) {
      if (!isCalendarDate(edit.localDate)) {
        throw new AppError('validation', { userMessage: 'Choose a valid day.' });
      }
      if (edit.localDate > localDateOf(now)) {
        throw new AppError('validation', {
          userMessage: 'Progress can’t be logged in the future.',
        });
      }
      // Today, later than now: it happened just now, not in the future.
      const moved = Math.min(sameClockOn(edit.localDate, row.logged_at), now);
      const t = validateLoggedAt(moved, now, counter.anchorDate);
      if (!t.ok) throw new AppError('validation', { userMessage: t.error });
      if (isCheck(counter)) {
        const w = periodContaining(counter.period, counter.anchorDate, edit.localDate);
        const fromW = periodContaining(counter.period, counter.anchorDate, row.local_date);
        if (w.start !== fromW.start) {
          assertNotDone(counter, await windowTotal(tx, counter.id, w));
        }
      }
      localDate = edit.localDate;
      loggedAt = t.value;
    }

    await tx.run(
      `UPDATE entries SET value = ?, note = ?, logged_at = ?, local_date = ?, timezone_offset_minutes = ?
       WHERE id = ?`,
      [value, note, loggedAt, localDate, timezoneOffsetMinutesAt(loggedAt), edit.entryId],
    );
    return { entryId: edit.entryId, counterId: counter.id, from: row.local_date, to: localDate };
  });
}
