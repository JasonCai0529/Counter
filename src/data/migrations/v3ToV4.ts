import {
  isCalendarDate,
  localDateOf,
  timezoneOffsetMinutesAt,
} from '../../domain/period/calendarDate';
import type { Logger } from '../../platform/logging/logger';
import { SCHEMA_V4 } from '../database/schema';
import type { SqlExecutor } from '../database/types';
import { tableExists } from './legacy';

export const LEGACY_UNTITLED = 'Untitled Counter';

type LegacyTask = {
  id: string;
  title: string | null;
  mode: string | null;
  target: number | null;
  unit: string | null;
  period: string | null;
  anchor: number | null;
  created_at: number | null;
};

type LegacyEntry = {
  id: string;
  task_id: string;
  value: number;
  logged_at: number;
  local_date: string | null;
};

export type V3ToV4Report = {
  counters: number;
  entries: number;
  droppedOrphans: number;
  droppedInvalid: number;
  legacyRewardPending: boolean;
};

const PERIODS = new Set(['daily', 'weekly', 'monthly']);
const BATCH = 500;

/**
 * Prototype v3 → production v4 (docs/06 "Migration: V3 → V4"). Runs inside the
 * caller's transaction; the version only advances if every check passes, so a
 * failure rolls back to an untouched v3 database.
 *
 * - IDs preserved; tasks → counters; blank titles → "Untitled Counter".
 * - Epoch anchor → local anchor_date (device zone at migration time).
 * - Visible order preserved (prototype listed newest first).
 * - Entries keep their local_date as day truth; created_at = logged_at.
 * - Unreachable task_id IS NULL / unknown-owner rows are dropped after
 *   diagnostic logging, as are non-positive legacy values (v4 requires > 0).
 * - The global reward row is parked in legacy_global_reward; copying it into
 *   per-Counter folders happens after commit, best-effort, so a media failure
 *   can never roll back progress.
 */
export async function migrateV3ToV4(
  db: SqlExecutor,
  now: number,
  log: Logger,
): Promise<V3ToV4Report> {
  const tasks = await db.all<LegacyTask>(
    'SELECT id, title, mode, target, unit, period, anchor, created_at FROM tasks ORDER BY created_at DESC, id ASC',
  );
  const orphanRow = await db.get<{ n: number }>(
    'SELECT COUNT(*) AS n FROM entries WHERE task_id IS NULL OR task_id NOT IN (SELECT id FROM tasks)',
  );
  const invalidRow = await db.get<{ n: number }>(
    'SELECT COUNT(*) AS n FROM entries WHERE task_id IN (SELECT id FROM tasks) AND NOT (value > 0)',
  );
  const expected = await db.get<{ n: number; total: number | null }>(
    'SELECT COUNT(*) AS n, SUM(value) AS total FROM entries WHERE task_id IN (SELECT id FROM tasks) AND value > 0',
  );
  const droppedOrphans = orphanRow?.n ?? 0;
  const droppedInvalid = invalidRow?.n ?? 0;
  if (droppedOrphans > 0)
    log.warn('migration.v4.orphan_entries_dropped', { count: droppedOrphans });
  if (droppedInvalid > 0)
    log.warn('migration.v4.nonpositive_entries_dropped', { count: droppedInvalid });

  const hasMedia = await tableExists(db, 'media');

  await db.exec(`
    ALTER TABLE tasks RENAME TO legacy_tasks;
    ALTER TABLE entries RENAME TO legacy_entries;
    DROP INDEX IF EXISTS idx_entries_task;
  `);
  await db.exec(SCHEMA_V4);

  let sort = 0;
  for (const t of tasks) {
    const title = (t.title ?? '').trim().replace(/\s+/g, ' ');
    const createdAt = Number.isFinite(t.created_at) ? (t.created_at as number) : now;
    const anchorMs = Number.isFinite(t.anchor) ? (t.anchor as number) : createdAt;
    await db.run(
      `INSERT INTO counters (id, title, mode, target, unit, period, anchor_date, status, sort_order,
         created_at, updated_at, completed_at, archived_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, NULL, NULL)`,
      [
        t.id,
        title.length > 0 ? title.slice(0, 60) : LEGACY_UNTITLED,
        t.mode === 'amount' ? 'amount' : 'tap',
        t.target != null && t.target > 0 ? t.target : null,
        (t.unit ?? '').trim().slice(0, 24),
        PERIODS.has(t.period ?? '') ? (t.period as string) : 'daily',
        localDateOf(anchorMs),
        sort++,
        createdAt,
        now,
      ],
    );
  }

  // Keyset-paged copy so very large histories never sit in memory at once.
  let lastId = '';
  for (;;) {
    const rows = await db.all<LegacyEntry>(
      `SELECT id, task_id, value, logged_at, local_date FROM legacy_entries
       WHERE id > ? AND task_id IN (SELECT id FROM counters) AND value > 0
       ORDER BY id LIMIT ${BATCH}`,
      [lastId],
    );
    if (rows.length === 0) break;
    for (const e of rows) {
      const localDate = isCalendarDate(e.local_date) ? e.local_date : localDateOf(e.logged_at);
      await db.run(
        `INSERT INTO entries (id, counter_id, value, note, logged_at, local_date, timezone_offset_minutes, created_at)
         VALUES (?, ?, ?, NULL, ?, ?, ?, ?)`,
        [
          e.id,
          e.task_id,
          e.value,
          e.logged_at,
          localDate,
          timezoneOffsetMinutesAt(e.logged_at),
          e.logged_at,
        ],
      );
    }
    lastId = rows[rows.length - 1]!.id;
  }

  let legacyRewardPending = false;
  if (hasMedia) {
    await db.exec(`
      CREATE TABLE legacy_global_reward (
        kind TEXT NOT NULL, uri TEXT NOT NULL, name TEXT NOT NULL,
        bytes INTEGER NOT NULL, duration_ms INTEGER
      );
      INSERT INTO legacy_global_reward (kind, uri, name, bytes, duration_ms)
        SELECT kind, uri, name, bytes, duration_ms FROM media WHERE id = 1;
      DROP TABLE media;
    `);
    const pending = await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM legacy_global_reward');
    legacyRewardPending = (pending?.n ?? 0) > 0;
  }

  // Invariant checks before commit: nothing valid may be lost.
  const counters = await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM counters');
  const migrated = await db.get<{ n: number; total: number | null }>(
    'SELECT COUNT(*) AS n, SUM(value) AS total FROM entries',
  );
  if ((counters?.n ?? -1) !== tasks.length) throw new Error('migration v4: counter count mismatch');
  if ((migrated?.n ?? -1) !== (expected?.n ?? 0))
    throw new Error('migration v4: entry count mismatch');
  if (Math.abs((migrated?.total ?? 0) - (expected?.total ?? 0)) > 1e-6) {
    throw new Error('migration v4: entry total mismatch');
  }
  const fk = await db.all('PRAGMA foreign_key_check');
  if (fk.length > 0) throw new Error('migration v4: foreign key violations');

  await db.exec('DROP TABLE legacy_entries; DROP TABLE legacy_tasks;');
  await db.exec('PRAGMA user_version = 4');

  return {
    counters: tasks.length,
    entries: migrated?.n ?? 0,
    droppedOrphans,
    droppedInvalid,
    legacyRewardPending,
  };
}
