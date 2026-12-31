import type { Counter } from '../../domain/counter/types';
import type { CalendarDate } from '../../domain/period/calendarDate';
import { computeInsights, type HourAggregate } from '../../domain/statistics/insights';
import { computeStatistics, type StatisticsReadModel } from '../../domain/statistics/statistics';
import type { SqlExecutor } from '../database/types';
import { getDailyAggregates } from './historyQueries';

/** Minutes in a day, for an entry's local time of day. */
const DAY_MINUTES = 1440;

/**
 * Entries grouped by local day and hour. The hour comes from the moment
 * logged and the offset of the zone it was logged in (minutes east of UTC),
 * so travel doesn't move old entries to other hours.
 */
export function getHourAggregates(
  db: SqlExecutor,
  counterId: string,
  target: number | null,
): Promise<HourAggregate[]> {
  return db.all<HourAggregate>(
    `SELECT local_date AS date,
       (((logged_at / 60000 + timezone_offset_minutes) % ${DAY_MINUTES}) + ${DAY_MINUTES}) % ${DAY_MINUTES} / 60 AS hour,
       SUM(value) AS sum, MAX(value) AS best, COUNT(*) AS count,
       SUM(CASE WHEN value >= ? THEN 1 ELSE 0 END) AS hits
     FROM entries WHERE counter_id = ?
     GROUP BY date, hour ORDER BY date ASC, hour ASC`,
    [target, counterId],
  );
}

export async function getStatistics(
  db: SqlExecutor,
  counter: Counter,
  today: CalendarDate,
): Promise<StatisticsReadModel> {
  const [daily, hourly] = await Promise.all([
    getDailyAggregates(db, counter.id, counter.goal),
    getHourAggregates(db, counter.id, counter.target),
  ]);
  const stats = computeStatistics(counter, daily, today);
  return {
    ...stats,
    insights: computeInsights(hourly, stats.currentWindow, counter.target != null, today),
  };
}
