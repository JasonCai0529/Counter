import type { SqlExecutor } from '../database/types';

/**
 * Prototype schema steps (v0 → v3), kept so any prototype database — however
 * old — reaches v3 before the production migration. Ported from the
 * prototype's db.ts; each step is transactional with its version bump.
 */

async function tableExists(db: SqlExecutor, name: string): Promise<boolean> {
  const row = await db.get<{ n: number }>(
    "SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table' AND name = ?",
    [name],
  );
  return (row?.n ?? 0) > 0;
}

/** v0 → v1: per-task ownership. Pre-v1 entries keep task_id NULL (unreachable). */
export async function legacyV0toV1(db: SqlExecutor): Promise<void> {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY, title TEXT NOT NULL, mode TEXT NOT NULL,
      target REAL NOT NULL, unit TEXT NOT NULL, created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS entries (
      id TEXT PRIMARY KEY, task_id TEXT, value REAL NOT NULL,
      logged_at INTEGER NOT NULL, local_date TEXT NOT NULL
    );
  `);
  const cols = await db.all<{ name: string }>('PRAGMA table_info(entries)');
  if (!cols.some((c) => c.name === 'task_id')) {
    await db.exec('ALTER TABLE entries ADD COLUMN task_id TEXT');
  }
  await db.exec(
    'CREATE INDEX IF NOT EXISTS idx_entries_task ON entries(task_id); PRAGMA user_version = 1;',
  );
}

/** v1 → v2: single global reward clip. */
export async function legacyV1toV2(db: SqlExecutor): Promise<void> {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS media (
      id INTEGER PRIMARY KEY CHECK (id = 1), kind TEXT NOT NULL, uri TEXT NOT NULL,
      name TEXT NOT NULL, bytes INTEGER NOT NULL, duration_ms INTEGER, added_at INTEGER NOT NULL
    );
    PRAGMA user_version = 2;
  `);
}

/** v2 → v3: nullable target, period + epoch anchor. */
export async function legacyV2toV3(db: SqlExecutor): Promise<void> {
  if (!(await tableExists(db, 'tasks'))) throw new Error('legacy v2 database has no tasks table');
  await db.exec(`
    CREATE TABLE tasks_v3 (
      id TEXT PRIMARY KEY, title TEXT NOT NULL, mode TEXT NOT NULL, target REAL,
      unit TEXT NOT NULL, period TEXT NOT NULL DEFAULT 'daily',
      anchor INTEGER NOT NULL, created_at INTEGER NOT NULL
    );
    INSERT INTO tasks_v3 (id, title, mode, target, unit, period, anchor, created_at)
      SELECT id, title, mode, target, unit, 'daily', created_at, created_at FROM tasks;
    DROP TABLE tasks;
    ALTER TABLE tasks_v3 RENAME TO tasks;
    PRAGMA user_version = 3;
  `);
}

export { tableExists };
