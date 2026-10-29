import type { Counter } from '../../domain/counter/types';
import type { CalendarDate } from '../../domain/period/calendarDate';
import type { PeriodWindow } from '../../domain/period/periods';
import { type DailyAggregate, summarizePeriods } from '../../domain/statistics/periodSummaries';
import type { SqlExecutor, SqlValue } from '../database/types';
import { ENTRY_COLUMNS, type EntryRow, measureAggregate, toEntry } from '../mappers';
import type { EntriesPage, EntryCursor, HistoryPage } from './readModels';

export const PERIOD_PAGE_SIZE = 30;
export const ENTRY_PAGE_SIZE = 50;

/**
 * Compact per-day aggregation; SQLite does the summing (docs/06). For one-go
 * Counters a day's value is its best attempt.
 */
export function getDailyAggregates(
  db: SqlExecutor,
  counterId: string,
  goal: Counter['goal'] = 'total',
): Promise<DailyAggregate[]> {
  return db.all<DailyAggregate>(
    `SELECT local_date AS date, ${measureAggregate(goal)}(value) AS total, COUNT(*) AS count
     FROM entries WHERE counter_id = ? GROUP BY local_date ORDER BY local_date ASC`,
    [counterId],
  );
}

/** Period summaries, newest first, paged. Zero periods included. */
export async function getPeriodHistory(
  db: SqlExecutor,
  counter: Counter,
  today: CalendarDate,
  offset = 0,
  limit = PERIOD_PAGE_SIZE,
): Promise<HistoryPage> {
  const aggregates = await getDailyAggregates(db, counter.id, counter.goal);
  const all = summarizePeriods(counter, aggregates, today);
  const periods = all.slice(offset, offset + limit);
  return { periods, hasMore: offset + limit < all.length, nextOffset: offset + periods.length };
}

/**
 * Keyset pagination on (logged_at, id) — stable with equal timestamps, no
 * gaps or duplicates, and no large OFFSET scans (docs/06). `window` limits
 * results to one period; omit it for Lifetime chronological history.
 */
export async function getEntriesPage(
  db: SqlExecutor,
  counterId: string,
  options: { window?: PeriodWindow | null; cursor?: EntryCursor | null; limit?: number } = {},
): Promise<EntriesPage> {
  const limit = options.limit ?? ENTRY_PAGE_SIZE;
  const where: string[] = ['counter_id = ?'];
  const params: SqlValue[] = [counterId];
  if (options.window) {
    where.push('local_date >= ?');
    params.push(options.window.start);
    if (options.window.end != null) {
      where.push('local_date < ?');
      params.push(options.window.end);
    }
  }
  if (options.cursor) {
    where.push('(logged_at < ? OR (logged_at = ? AND id < ?))');
    params.push(options.cursor.loggedAt, options.cursor.loggedAt, options.cursor.id);
  }
  params.push(limit + 1);
  const rows = await db.all<EntryRow>(
    `SELECT ${ENTRY_COLUMNS} FROM entries WHERE ${where.join(' AND ')}
     ORDER BY logged_at DESC, id DESC LIMIT ?`,
    params,
  );
  const page = rows.slice(0, limit).map(toEntry);
  const last = page[page.length - 1];
  return {
    entries: page,
    nextCursor: rows.length > limit && last ? { loggedAt: last.loggedAt, id: last.id } : null,
  };
}

export async function getWindowTotal(
  db: SqlExecutor,
  counterId: string,
  window: PeriodWindow,
  goal: Counter['goal'] = 'total',
) {
  const agg = measureAggregate(goal);
  const row = await db.get<{ total: number | null; n: number }>(
    window.end == null
      ? `SELECT ${agg}(value) AS total, COUNT(*) AS n FROM entries WHERE counter_id = ? AND local_date >= ?`
      : `SELECT ${agg}(value) AS total, COUNT(*) AS n FROM entries WHERE counter_id = ? AND local_date >= ? AND local_date < ?`,
    window.end == null ? [counterId, window.start] : [counterId, window.start, window.end],
  );
  return { total: row?.total ?? 0, entryCount: row?.n ?? 0 };
}
