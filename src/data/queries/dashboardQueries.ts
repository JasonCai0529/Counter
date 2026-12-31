import { combineMeasure, isCounterMeasure } from '../../domain/counter/types';
import { periodContaining } from '../../domain/period/periods';
import { progressFraction } from '../../domain/progress/rules';
import type { CalendarDate } from '../../domain/period/calendarDate';
import type { SqlExecutor, SqlValue } from '../database/types';
import {
  COUNTER_COLUMNS,
  COUNTER_MEASURE_SQL,
  type CounterRow,
  MIXED_MEASURE,
  toCounter,
} from '../mappers';
import { bucketRecent, stripWindows } from './counterQueries';
import type { ActivityPage, DashboardCounter, DashboardReadModel, EntryCursor } from './readModels';

export const ACTIVITY_PAGE_SIZE = 30;

/**
 * The Dashboard read model in a fixed number of queries, whatever the number
 * of Counters (docs/05: no N+1): active Counters, one grouped daily
 * aggregate bounded by the earliest window in play, Lifetime totals, the
 * newest entry and the past-Counter count.
 */
export async function getDashboard(
  db: SqlExecutor,
  today: CalendarDate,
): Promise<DashboardReadModel> {
  const rows = await db.all<CounterRow>(
    `SELECT ${COUNTER_COLUMNS} FROM counters WHERE status = 'active' ORDER BY sort_order ASC, created_at DESC`,
  );
  const counters = rows.map(toCounter);
  const plans = counters.map((counter) => {
    const window = periodContaining(counter.period, counter.anchorDate, today);
    const windows = stripWindows(counter, today);
    const stripStart = windows[0]?.start ?? today;
    // Lifetime totals come from their own query; only the strip bounds the scan.
    const from = window.end == null || stripStart < window.start ? stripStart : window.start;
    return { counter, window, windows, from };
  });
  const earliest = plans.reduce<string>((min, p) => (p.from < min ? p.from : min), today);

  const [daily, lifetime, latest, past] = await Promise.all([
    counters.length === 0
      ? Promise.resolve([] as { counter_id: string; date: string; total: number; n: number }[])
      : db.all<{ counter_id: string; date: string; total: number; n: number }>(
          `SELECT e.counter_id, e.local_date AS date, ${MIXED_MEASURE} AS total, COUNT(*) AS n
           FROM entries e JOIN counters c ON c.id = e.counter_id
           WHERE c.status = 'active' AND e.local_date >= ?
           GROUP BY e.counter_id, e.local_date`,
          [earliest],
        ),
    db.all<{ counter_id: string; total: number }>(
      `SELECT e.counter_id, ${MIXED_MEASURE} AS total FROM entries e JOIN counters c ON c.id = e.counter_id
       WHERE c.status = 'active' AND c.period = 'lifetime' GROUP BY e.counter_id`,
    ),
    getRecentActivity(db, null, 1),
    db.get<{ n: number }>(
      "SELECT COUNT(*) AS n FROM counters WHERE status IN ('completed','archived')",
    ),
  ]);

  const byCounter = new Map<string, { date: string; total: number; n: number }[]>();
  for (const d of daily) {
    const list = byCounter.get(d.counter_id) ?? [];
    list.push(d);
    byCounter.set(d.counter_id, list);
  }
  const lifetimeTotals = new Map(lifetime.map((l) => [l.counter_id, l.total]));

  let progressedToday = 0;
  let entriesToday = 0;
  let targetsReached = 0;
  let targetedCount = 0;
  const cards: DashboardCounter[] = plans.map(({ counter, window, windows }) => {
    const days = byCounter.get(counter.id) ?? [];
    let currentTotal = 0;
    let todayTotal = 0;
    for (const d of days) {
      if (d.date >= window.start && (window.end == null || d.date < window.end))
        currentTotal = combineMeasure(counter.goal, currentTotal, d.total);
      if (d.date === today) {
        todayTotal = combineMeasure(counter.goal, todayTotal, d.total);
        entriesToday += d.n;
      }
    }
    if (window.end == null) currentTotal = lifetimeTotals.get(counter.id) ?? 0;
    if (todayTotal > 0) progressedToday += 1;
    const fraction = progressFraction(currentTotal, counter.target, counter.goal);
    const targetReached = counter.target != null && currentTotal >= counter.target;
    if (counter.target != null) targetedCount += 1;
    if (targetReached) targetsReached += 1;
    return {
      counter,
      window,
      currentTotal,
      fraction,
      targetReached,
      todayTotal,
      recent: bucketRecent(windows, days, counter.goal),
    };
  });

  return {
    today,
    counters: cards,
    summary: {
      activeCount: counters.length,
      progressedToday,
      entriesToday,
      targetsReached,
      targetedCount,
    },
    latestActivity: latest.items[0] ?? null,
    pastCount: past?.n ?? 0,
  };
}

/**
 * Entries of every active Counter, newest first (D-059). Keyset paging on
 * (logged_at, id), like a Counter's history: no gaps, repeats or OFFSET scans.
 */
export async function getRecentActivity(
  db: SqlExecutor,
  cursor: EntryCursor | null = null,
  limit = ACTIVITY_PAGE_SIZE,
): Promise<ActivityPage> {
  const params: SqlValue[] = cursor ? [cursor.loggedAt, cursor.loggedAt, cursor.id] : [];
  const rows = await db.all<{
    id: string;
    counter_id: string;
    value: number;
    note: string | null;
    logged_at: number;
    local_date: string;
    title: string;
    unit: string;
    mode: string;
    goal: string;
    measure: string;
  }>(
    `SELECT e.id, e.counter_id, e.value, e.note, e.logged_at, e.local_date, c.title, c.unit, c.mode, c.goal, ${COUNTER_MEASURE_SQL} AS measure
     FROM entries e JOIN counters c ON c.id = e.counter_id
     WHERE c.status = 'active'${cursor ? ' AND (e.logged_at < ? OR (e.logged_at = ? AND e.id < ?))' : ''}
     ORDER BY e.logged_at DESC, e.id DESC LIMIT ?`,
    [...params, limit + 1],
  );
  const page = rows.slice(0, limit);
  const last = page[page.length - 1];
  return {
    items: page.map((r) => ({
      entryId: r.id,
      counterId: r.counter_id,
      title: r.title,
      unit: r.unit,
      mode: r.mode === 'amount' ? 'amount' : 'tap',
      goal: r.goal === 'single' ? 'single' : 'total',
      measure: isCounterMeasure(r.measure) ? r.measure : 'count',
      value: r.value,
      note: r.note,
      loggedAt: r.logged_at,
      localDate: r.local_date,
    })),
    nextCursor: rows.length > limit && last ? { loggedAt: last.logged_at, id: last.id } : null,
  };
}
