import { combineMeasure, type CounterGoal, type CounterMode } from '../../domain/counter/types';
import { localDateOf, timezoneOffsetMinutesAt } from '../../domain/period/calendarDate';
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
