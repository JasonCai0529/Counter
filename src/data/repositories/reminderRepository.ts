import { localDateOf } from '../../domain/period/calendarDate';
import { isValidReminderMinutes } from '../../domain/reminder/types';
import type { ReminderCandidate } from '../../domain/reminder/planner';
import { AppError } from '../../shared/errors/AppError';
import type { SqlExecutor } from '../database/types';
import { type AppDatabase, writeTransaction } from '../database/writeQueue';
import { loadCounter } from './counterRepository';

export function saveReminder(
  db: AppDatabase,
  counterId: string,
  config: { enabled: boolean; timeMinutes: number },
  now = Date.now(),
): Promise<void> {
  if (!isValidReminderMinutes(config.timeMinutes)) {
    return Promise.reject(new AppError('validation', { userMessage: 'Choose a valid time.' }));
  }
  return writeTransaction(db, async (tx) => {
    await loadCounter(tx, counterId);
    await tx.run(
      `INSERT INTO counter_reminders (counter_id, enabled, time_minutes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(counter_id) DO UPDATE SET enabled = excluded.enabled,
         time_minutes = excluded.time_minutes, updated_at = excluded.updated_at`,
      [counterId, config.enabled ? 1 : 0, config.timeMinutes, now, now],
    );
  });
}

/** Everything the reminder planner needs, in one query. */
export async function listReminderCandidates(db: SqlExecutor): Promise<ReminderCandidate[]> {
  const rows = await db.all<{
    id: string;
    title: string;
    status: string;
    enabled: number;
    time_minutes: number;
    last_date: string | null;
    timer_started_at: number | null;
  }>(
    `SELECT c.id, c.title, c.status, r.enabled, r.time_minutes, c.timer_started_at,
       (SELECT MAX(e.local_date) FROM entries e WHERE e.counter_id = c.id) AS last_date
     FROM counter_reminders r JOIN counters c ON c.id = r.counter_id
     WHERE r.enabled = 1`,
  );
  return rows.map((r) => ({
    counterId: r.id,
    title: r.title,
    active: r.status === 'active',
    enabled: r.enabled === 1,
    timeMinutes: r.time_minutes,
    // A timer running now is progress today: no "nothing recorded" nudge.
    lastProgressDate: r.timer_started_at != null ? localDateOf(Date.now()) : r.last_date,
  }));
}
