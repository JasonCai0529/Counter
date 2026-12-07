import type { SqlExecutor } from '../database/types';
import { type CounterRow, MIXED_MEASURE, toCounter } from '../mappers';
import type { PastCounter } from './readModels';

export async function listPastCounters(db: SqlExecutor): Promise<PastCounter[]> {
  const rows = await db.all<
    CounterRow & { lifetime: number | null; n: number; last_date: string | null }
  >(
    `SELECT c.id, c.title, c.mode, c.goal, c.target, c.unit, c.measure, c.checkoff, c.timer_started_at, c.period, c.anchor_date, c.status, c.sort_order,
       c.created_at, c.updated_at, c.completed_at, c.archived_at,
       ${MIXED_MEASURE} AS lifetime, COUNT(e.id) AS n, MAX(e.local_date) AS last_date
     FROM counters c LEFT JOIN entries e ON e.counter_id = c.id
     WHERE c.status IN ('completed','archived')
     GROUP BY c.id
     ORDER BY COALESCE(c.completed_at, c.archived_at) DESC`,
  );
  return rows.map((r) => ({
    counter: toCounter(r),
    lifetimeTotal: r.lifetime ?? 0,
    entryCount: r.n,
    lastActiveDate: r.last_date,
  }));
}
