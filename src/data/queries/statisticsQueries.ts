import type { Counter } from '../../domain/counter/types';
import type { CalendarDate } from '../../domain/period/calendarDate';
import { computeStatistics, type StatisticsReadModel } from '../../domain/statistics/statistics';
import type { SqlExecutor } from '../database/types';
import { getDailyAggregates } from './historyQueries';

export async function getStatistics(
  db: SqlExecutor,
  counter: Counter,
  today: CalendarDate,
): Promise<StatisticsReadModel> {
  return computeStatistics(counter, await getDailyAggregates(db, counter.id, counter.goal), today);
}
