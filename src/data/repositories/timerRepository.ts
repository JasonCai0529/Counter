import { combineMeasure, type Counter, isTimed } from '../../domain/counter/types';
import { localDateOf, timezoneOffsetMinutesAt } from '../../domain/period/calendarDate';
import { dateInWindow, periodContaining } from '../../domain/period/periods';
import { newId } from '../../domain/progress/ids';
import { isTargetCrossing } from '../../domain/progress/rules';
import type { RecordOutcome } from '../../domain/progress/types';
import { MIN_SESSION_MS, splitSession } from '../../domain/timer/session';
import { AppError } from '../../shared/errors/AppError';
import type { SqlExecutor } from '../database/types';
import { type AppDatabase, writeTransaction } from '../database/writeQueue';
import { loadCounter } from './counterRepository';
import { windowTotal } from './progressRepository';

/** A stopped session: the add it became, and what Undo needs to resume it. */
export type StopOutcome = RecordOutcome & {
  /** Every entry the session became (more than one if it crossed midnight). */
  entryIds: string[];
  startedAt: number;
};

/**
 * Starts a time Counter's timer (D-039). Only the start instant is stored:
 * elapsed time is always now − start, so the session keeps going while the
 * app is in the background, closed or killed. Starting a running timer is a
 * no-op that reports the original start.
 */
export function startTimer(
  db: AppDatabase,
  counterId: string,
  now = Date.now(),
): Promise<{ startedAt: number }> {
  return writeTransaction(db, async (tx) => {
    const counter = await loadCounter(tx, counterId);
    if (counter.status !== 'active') throw new AppError('counter_inactive');
    if (!isTimed(counter)) {
      throw new AppError('validation', { userMessage: 'Only timers can be started.' });
    }
    if (counter.timerStartedAt != null) return { startedAt: counter.timerStartedAt };
    await tx.run('UPDATE counters SET timer_started_at = ? WHERE id = ?', [now, counterId]);
    return { startedAt: now };
  });
}

/**
 * Ends a running session inside an open transaction and records it: one
 * entry per local day it touched, each ending when its share ended. The
 * crossing is judged on the current period exactly as for any other add —
 * this is the timer's Add (docs/05). Null when nothing was running, or the
 * session was too short to be anything but a slip.
 */
export async function stopTimerTx(
  tx: SqlExecutor,
  counter: Counter,
  now: number,
): Promise<StopOutcome | null> {
  const startedAt = counter.timerStartedAt;
  if (startedAt == null) return null;
  await tx.run('UPDATE counters SET timer_started_at = NULL WHERE id = ?', [counter.id]);
  if (now - startedAt < MIN_SESSION_MS) return null;
  const parts = splitSession(startedAt, now);
  if (parts.length === 0) return null;

  const window = periodContaining(counter.period, counter.anchorDate, localDateOf(now));
  const before = await windowTotal(tx, counter.id, window, counter.goal);
  const entryIds: string[] = [];
  let value = 0;
  let inCurrentPeriod = false;
  for (const part of parts) {
    const id = newId();
    entryIds.push(id);
    await tx.run(
      `INSERT INTO entries (id, counter_id, value, note, logged_at, local_date, timezone_offset_minutes, created_at)
       VALUES (?, ?, ?, NULL, ?, ?, ?, ?)`,
      [
        id,
        counter.id,
        part.minutes,
        part.loggedAt,
        part.localDate,
        timezoneOffsetMinutesAt(part.loggedAt),
        now,
      ],
    );
    if (dateInWindow(window, part.localDate)) {
      inCurrentPeriod = true;
      value = combineMeasure(counter.goal, value, part.minutes);
    }
  }
  const after = await windowTotal(tx, counter.id, window, counter.goal);
  const last = parts[parts.length - 1]!;
  return {
    entryId: entryIds[entryIds.length - 1]!,
    entryIds,
    startedAt,
    counterId: counter.id,
    value,
    before,
    after,
    ceremony: inCurrentPeriod && isTargetCrossing(before, after, counter.target),
    inCurrentPeriod,
    localDate: last.localDate,
  };
}

/**
 * Stops the timer and records the session. Null when the session was too
 * short to keep (the timer is still cleared).
 */
export function stopTimer(
  db: AppDatabase,
  counterId: string,
  now = Date.now(),
): Promise<StopOutcome | null> {
  return writeTransaction(db, async (tx) => {
    const counter = await loadCounter(tx, counterId);
    if (counter.timerStartedAt == null) {
      throw new AppError('validation', { userMessage: 'This timer wasn’t running.' });
    }
    return stopTimerTx(tx, counter, now);
  });
}

/** Ends a running session without recording it. */
export function discardTimer(db: AppDatabase, counterId: string): Promise<{ discarded: boolean }> {
  return writeTransaction(db, async (tx) => {
    const r = await tx.run(
      'UPDATE counters SET timer_started_at = NULL WHERE id = ? AND timer_started_at IS NOT NULL',
      [counterId],
    );
    return { discarded: r.changes > 0 };
  });
}

/**
 * Undo for a stop: the session's entries go, and the timer runs again from
 * its original start — as if Stop had never been pressed. Resuming is
 * skipped if the Counter is no longer active or a new session has begun.
 */
export function undoTimerStop(
  db: AppDatabase,
  stop: { counterId: string; entryIds: string[]; startedAt: number },
): Promise<{ resumed: boolean }> {
  return writeTransaction(db, async (tx) => {
    for (const id of stop.entryIds) await tx.run('DELETE FROM entries WHERE id = ?', [id]);
    const r = await tx.run(
      `UPDATE counters SET timer_started_at = ?
       WHERE id = ? AND status = 'active' AND measure = 'time' AND timer_started_at IS NULL`,
      [stop.startedAt, stop.counterId],
    );
    return { resumed: r.changes > 0 };
  });
}

/** A timer that is running now, for the Live Activity (D-044). */
export type RunningTimerRow = { counterId: string; title: string; startedAt: number };

/** Every active timer Counter whose timer is running, oldest first. */
export async function runningTimers(read: SqlExecutor): Promise<RunningTimerRow[]> {
  const rows = await read.all<{ id: string; title: string; timer_started_at: number }>(
    `SELECT id, title, timer_started_at FROM counters
     WHERE timer_started_at IS NOT NULL AND status = 'active' AND measure = 'time'
     ORDER BY timer_started_at, id`,
  );
  return rows.map((r) => ({ counterId: r.id, title: r.title, startedAt: r.timer_started_at }));
}
