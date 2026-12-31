import type { AudioClip, CounterReward } from '../../domain/reward/types';
import { AppError } from '../../shared/errors/AppError';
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
      `INSERT INTO counter_rewards (counter_id, kind, relative_path, original_name, bytes, duration_ms, clip_start_ms, clip_ms, added_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(counter_id) DO UPDATE SET kind = excluded.kind, relative_path = excluded.relative_path,
         original_name = excluded.original_name, bytes = excluded.bytes, duration_ms = excluded.duration_ms,
         clip_start_ms = excluded.clip_start_ms, clip_ms = excluded.clip_ms,
         updated_at = excluded.updated_at`,
      [
        reward.counterId,
        reward.kind,
        reward.relativePath,
        reward.originalName,
        reward.bytes,
        reward.durationMs,
        reward.clip?.startMs ?? null,
        reward.clip?.lengthMs ?? null,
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

/** Changes which part of a sound reward plays; null plays the whole sound. */
export function setRewardClip(
  db: AppDatabase,
  counterId: string,
  clip: AudioClip | null,
  now: number = Date.now(),
): Promise<CounterReward> {
  return writeTransaction(db, async (tx) => {
    const reward = await getRewardTx(tx, counterId);
    if (!reward || reward.kind !== 'audio')
      throw new AppError('validation', { userMessage: 'This Counter has no sound to trim.' });
    await tx.run(
      'UPDATE counter_rewards SET clip_start_ms = ?, clip_ms = ?, updated_at = ? WHERE counter_id = ?',
      [clip?.startMs ?? null, clip?.lengthMs ?? null, now, counterId],
    );
    return { ...reward, clip, updatedAt: now };
  });
}
