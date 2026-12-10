import type { Counter, CounterDraft, CounterStatus } from '../../domain/counter/types';
import { validateDraft } from '../../domain/counter/validation';
import { localDateOf } from '../../domain/period/calendarDate';
import { newId } from '../../domain/progress/ids';
import { AppError } from '../../shared/errors/AppError';
import type { SqlExecutor } from '../database/types';
import { type AppDatabase, writeTransaction } from '../database/writeQueue';
import { COUNTER_COLUMNS, type CounterRow, measureColumns, toCounter } from '../mappers';
import { stopTimerTx } from './timerRepository';

export async function loadCounter(tx: SqlExecutor, id: string): Promise<Counter> {
  const row = await tx.get<CounterRow>(`SELECT ${COUNTER_COLUMNS} FROM counters WHERE id = ?`, [
    id,
  ]);
  if (!row) throw new AppError('counter_not_found', { detail: id });
  return toCounter(row);
}

/**
 * New Counters go to the top of the active order so the one just created is
 * the first thing seen on the Dashboard. Anchor = local creation date.
 */
export function createCounter(
  db: AppDatabase,
  draft: CounterDraft,
  now = Date.now(),
): Promise<Counter> {
  const valid = validateDraft(draft);
  if (!valid.ok) return Promise.reject(new AppError('validation', { userMessage: valid.error }));
  const d = valid.value;
  return writeTransaction(db, async (tx) => {
    const min = await tx.get<{ m: number | null }>(
      "SELECT MIN(sort_order) AS m FROM counters WHERE status = 'active'",
    );
    const sortOrder = (min?.m ?? 1) - 1;
    const id = newId();
    const anchorDate = localDateOf(now);
    const stored = measureColumns(d.measure);
    await tx.run(
      `INSERT INTO counters (id, title, mode, goal, measure, checkoff, target, unit, period, anchor_date, status, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)`,
      [
        id,
        d.title,
        d.mode,
        d.goal,
        stored.measure,
        stored.checkoff,
        d.target,
        d.unit,
        d.period,
        anchorDate,
        sortOrder,
        now,
        now,
      ],
    );
    return loadCounter(tx, id);
  });
}

/**
 * Configuration edits never rewrite entries and never touch anchor_date.
 * Mode and goal can change only while the Counter has no entries (D-014); the check
 * runs inside the same transaction as the update.
 */
export function updateCounter(
  db: AppDatabase,
  id: string,
  draft: CounterDraft,
  now = Date.now(),
): Promise<Counter> {
  const valid = validateDraft(draft);
  if (!valid.ok) return Promise.reject(new AppError('validation', { userMessage: valid.error }));
  const d = valid.value;
  return writeTransaction(db, async (tx) => {
    const current = await loadCounter(tx, id);
    // How a target is reached — and what an amount stands for — is part of
    // what the history means, like mode.
    if (current.mode !== d.mode || current.goal !== d.goal || current.measure !== d.measure) {
      const n = await tx.get<{ n: number }>(
        'SELECT COUNT(*) AS n FROM entries WHERE counter_id = ?',
        [id],
      );
      if ((n?.n ?? 0) > 0) throw new AppError('mode_locked');
    }
    const stored = measureColumns(d.measure);
    await tx.run(
      // A timer only runs on a time Counter.
      `UPDATE counters SET title = ?, mode = ?, goal = ?, measure = ?, checkoff = ?, target = ?, unit = ?, period = ?, updated_at = ?,
         timer_started_at = CASE WHEN ? = 'time' THEN timer_started_at ELSE NULL END
       WHERE id = ?`,
      [
        d.title,
        d.mode,
        d.goal,
        stored.measure,
        stored.checkoff,
        d.target,
        d.unit,
        d.period,
        now,
        stored.measure,
        id,
      ],
    );
    return loadCounter(tx, id);
  });
}

/**
 * Lifecycle transitions (docs/06). History is never touched. A timer still
 * running when its Counter is completed or archived is stopped and its
 * session kept: earned time is never thrown away.
 */
export function setCounterStatus(
  db: AppDatabase,
  id: string,
  status: CounterStatus,
  now = Date.now(),
): Promise<Counter> {
  return writeTransaction(db, async (tx) => {
    const current = await loadCounter(tx, id);
    if (status !== 'active') await stopTimerTx(tx, current, now);
    if (status === 'active') {
      // Reopened/restored Counters return at the top of the active order.
      const min = await tx.get<{ m: number | null }>(
        "SELECT MIN(sort_order) AS m FROM counters WHERE status = 'active'",
      );
      await tx.run(
        "UPDATE counters SET status = 'active', completed_at = NULL, archived_at = NULL, sort_order = ?, updated_at = ? WHERE id = ?",
        [current.status === 'active' ? current.sortOrder : (min?.m ?? 1) - 1, now, id],
      );
    } else if (status === 'completed') {
      await tx.run(
        "UPDATE counters SET status = 'completed', completed_at = ?, archived_at = NULL, updated_at = ? WHERE id = ?",
        [now, now, id],
      );
    } else {
      await tx.run(
        "UPDATE counters SET status = 'archived', archived_at = ?, completed_at = NULL, updated_at = ? WHERE id = ?",
        [now, now, id],
      );
    }
    return loadCounter(tx, id);
  });
}

/** Persists a manual order for active Counters in one transaction. */
export function reorderActiveCounters(
  db: AppDatabase,
  orderedIds: readonly string[],
  now = Date.now(),
) {
  return writeTransaction(db, async (tx) => {
    let i = 0;
    for (const id of orderedIds) {
      await tx.run(
        "UPDATE counters SET sort_order = ?, updated_at = ? WHERE id = ? AND status = 'active'",
        [i++, now, id],
      );
    }
  });
}

/** Permanent deletion; foreign keys cascade entries, reward and reminder rows. */
export function deleteCounter(db: AppDatabase, id: string): Promise<{ deleted: boolean }> {
  return writeTransaction(db, async (tx) => {
    const res = await tx.run('DELETE FROM counters WHERE id = ?', [id]);
    return { deleted: res.changes > 0 };
  });
}

export function deleteAllCounterData(db: AppDatabase): Promise<void> {
  return writeTransaction(db, async (tx) => {
    await tx.run('DELETE FROM day_tasks');
    await tx.run('DELETE FROM task_routines');
    await tx.run('DELETE FROM counters');
    await tx.exec('DROP TABLE IF EXISTS legacy_global_reward');
  });
}
