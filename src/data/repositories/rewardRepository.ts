import type { CounterReward } from '../../domain/reward/types';
import type { SqlExecutor } from '../database/types';
import { type AppDatabase, writeTransaction } from '../database/writeQueue';
import { REWARD_COLUMNS, type RewardRow, toReward } from '../mappers';
import { loadCounter } from './counterRepository';

export async function getRewardTx(
  tx: SqlExecutor,
  counterId: string,
): Promise<CounterReward | null> {
  const row = await tx.get<RewardRow>(
    `SELECT ${REWARD_COLUMNS} FROM counter_rewards WHERE counter_id = ?`,
    [counterId],
  );
  return row ? toReward(row) : null;
}

/** Upserts the Counter's reward and returns the one it replaced, if any. */
export function saveReward(db: AppDatabase, reward: CounterReward): Promise<CounterReward | null> {
  return writeTransaction(db, async (tx) => {
    await loadCounter(tx, reward.counterId);
    const previous = await getRewardTx(tx, reward.counterId);
    await tx.run(
      `INSERT INTO counter_rewards (counter_id, kind, relative_path, original_name, bytes, duration_ms, added_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(counter_id) DO UPDATE SET kind = excluded.kind, relative_path = excluded.relative_path,
         original_name = excluded.original_name, bytes = excluded.bytes, duration_ms = excluded.duration_ms,
         updated_at = excluded.updated_at`,
      [
        reward.counterId,
        reward.kind,
        reward.relativePath,
        reward.originalName,
        reward.bytes,
        reward.durationMs,
        reward.addedAt,
        reward.updatedAt,
      ],
    );
    return previous;
  });
}

export function removeReward(db: AppDatabase, counterId: string): Promise<CounterReward | null> {
  return writeTransaction(db, async (tx) => {
    const previous = await getRewardTx(tx, counterId);
    await tx.run('DELETE FROM counter_rewards WHERE counter_id = ?', [counterId]);
    return previous;
  });
}
