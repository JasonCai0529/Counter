import type { Counter } from '../../domain/counter/types';
import { AppError } from '../../shared/errors/AppError';
import type { SqlExecutor } from '../database/types';
import { COUNTER_COLUMNS, type CounterRow, toCounter } from '../mappers';

/** The Counter a write is about, read inside its transaction; rejects when it is gone. */
export async function loadCounter(tx: SqlExecutor, id: string): Promise<Counter> {
  const row = await tx.get<CounterRow>(`SELECT ${COUNTER_COLUMNS} FROM counters WHERE id = ?`, [
    id,
  ]);
  if (!row) throw new AppError('counter_not_found', { detail: id });
  return toCounter(row);
}
