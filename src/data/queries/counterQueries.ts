import { periodContaining, recentWindows } from '../../domain/period/periods';
import type { SqlExecutor } from '../database/types';
import {
  COUNTER_COLUMNS,
  type CounterRow,
  measureAggregate,
  type ReminderRow,
  REWARD_COLUMNS,
  type RewardRow,
  toCounter,
  toReminder,
  toReward,
} from '../mappers';
import type { CounterReadModel, RecentPeriod } from './readModels';
import { combineMeasure, type Counter, type CounterGoal } from '../../domain/counter/types';
import type { CalendarDate } from '../../domain/period/calendarDate';

/** Mini-ring strip span by cadence; Lifetime shows the last seven days. */
export const STRIP_SPAN: Record<Counter['period'], number> = {
  daily: 7,
  weekly: 6,
  monthly: 6,
  lifetime: 7,
};

export async function getCounter(db: SqlExecutor, id: string): Promise<Counter | null> {
  const row = await db.get<CounterRow>(`SELECT ${COUNTER_COLUMNS} FROM counters WHERE id = ?`, [
    id,
  ]);
  return row ? toCounter(row) : null;
}

/** Windows for the strip. Lifetime gets daily context rather than fake periods. */
export function stripWindows(counter: Counter, today: CalendarDate) {
  return counter.period === 'lifetime'
    ? recentWindows('daily', counter.anchorDate, today, STRIP_SPAN.lifetime)
    : recentWindows(counter.period, counter.anchorDate, today, STRIP_SPAN[counter.period]);
}

export function bucketRecent(
  windows: ReturnType<typeof stripWindows>,
  daily: readonly { date: string; total: number }[],
  goal: CounterGoal = 'total',
): RecentPeriod[] {
  return windows.map((w, i) => {
    let total = 0;
    for (const d of daily)
      if (d.date >= w.start && (w.end == null || d.date < w.end))
        total = combineMeasure(goal, total, d.total);
    return { key: w.start, window: w, total, isCurrent: i === windows.length - 1 };
  });
}

export async function getCounterDetail(
  db: SqlExecutor,
  id: string,
  today: CalendarDate,
): Promise<CounterReadModel | null> {
  const counter = await getCounter(db, id);
  if (!counter) return null;
  const window = periodContaining(counter.period, counter.anchorDate, today);
  const windows = stripWindows(counter, today);
  const from = windows[0]?.start ?? today;

  const agg = measureAggregate(counter.goal);
  const [totals, daily, reward, reminder] = await Promise.all([
    db.get<{ n: number; cur: number | null }>(
      `SELECT COUNT(*) AS n,
         ${agg}(CASE WHEN local_date >= ? AND (? IS NULL OR local_date < ?) THEN value END) AS cur
       FROM entries WHERE counter_id = ?`,
      [window.start, window.end, window.end, id],
    ),
    db.all<{ date: string; total: number }>(
      `SELECT local_date AS date, ${agg}(value) AS total FROM entries
       WHERE counter_id = ? AND local_date >= ? GROUP BY local_date`,
      [id, from],
    ),
    db.get<RewardRow>(`SELECT ${REWARD_COLUMNS} FROM counter_rewards WHERE counter_id = ?`, [id]),
    db.get<ReminderRow>(
      'SELECT counter_id, enabled, time_minutes, created_at, updated_at FROM counter_reminders WHERE counter_id = ?',
      [id],
    ),
  ]);

  return {
    counter,
    today,
    window,
    currentTotal: totals?.cur ?? 0,
    entryCount: totals?.n ?? 0,
    recent: bucketRecent(windows, daily, counter.goal),
    reward: reward ? toReward(reward) : null,
    reminder: reminder ? toReminder(reminder) : null,
  };
}
