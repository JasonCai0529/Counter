import type { SqlExecutor } from '../database/types';
import { type AppDatabase, writeTransaction } from '../database/writeQueue';

export type LegacyGlobalReward = {
  kind: 'audio' | 'video';
  uri: string;
  name: string;
  bytes: number;
  durationMs: number | null;
};

async function hasTable(db: SqlExecutor): Promise<boolean> {
  const row = await db.get<{ n: number }>(
    "SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table' AND name = 'legacy_global_reward'",
  );
  return (row?.n ?? 0) > 0;
}

export async function getLegacyGlobalReward(db: SqlExecutor): Promise<LegacyGlobalReward | null> {
  if (!(await hasTable(db))) return null;
  const row = await db.get<{
    kind: string;
    uri: string;
    name: string;
    bytes: number;
    duration_ms: number | null;
  }>('SELECT kind, uri, name, bytes, duration_ms FROM legacy_global_reward LIMIT 1');
  if (!row) return null;
  return {
    kind: row.kind === 'audio' ? 'audio' : 'video',
    uri: row.uri,
    name: row.name,
    bytes: row.bytes,
    durationMs: row.duration_ms,
  };
}

export async function listCounterIdsWithoutReward(db: SqlExecutor): Promise<string[]> {
  const rows = await db.all<{ id: string }>(
    'SELECT id FROM counters WHERE id NOT IN (SELECT counter_id FROM counter_rewards)',
  );
  return rows.map((r) => r.id);
}

export function clearLegacyGlobalReward(db: AppDatabase): Promise<void> {
  return writeTransaction(db, async (tx) => {
    await tx.exec('DROP TABLE IF EXISTS legacy_global_reward');
  });
}
