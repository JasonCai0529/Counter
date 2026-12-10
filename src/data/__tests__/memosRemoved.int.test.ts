import { logger } from '../../platform/logging/logger';
import {
  SCHEMA_V4,
  SCHEMA_V5_STEP,
  SCHEMA_V6_STEP,
  SCHEMA_V7_STEP,
  SCHEMA_V8_STEP,
  SCHEMA_VERSION,
} from '../database/schema';
import { migrateDatabase } from '../migrations/migrate';
import { nodeConnection, openTestDb, tempDbFile } from './nodeSqlite';

/** The v9 `memos` table exactly as v9 created it (D-042). */
const V9_MEMOS = `
CREATE TABLE IF NOT EXISTS memos (
  id TEXT PRIMARY KEY,
  body TEXT NOT NULL CHECK (length(body) <= 20000),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_memos_updated ON memos(updated_at DESC);
`;

function v8Base(conn: ReturnType<typeof nodeConnection>) {
  conn.raw.exec(SCHEMA_V4);
  conn.raw.exec(SCHEMA_V5_STEP);
  conn.raw.exec(SCHEMA_V6_STEP);
  conn.raw.exec(SCHEMA_V7_STEP);
  conn.raw.exec(SCHEMA_V8_STEP);
  conn.raw
    .exec(`INSERT INTO counters (id, title, mode, target, unit, period, anchor_date, created_at, updated_at)
    VALUES ('c1', 'Reading', 'amount', 30, 'pages', 'daily', '2026-10-01', 1, 1);
    INSERT INTO entries (id, counter_id, value, logged_at, local_date, timezone_offset_minutes, created_at)
    VALUES ('e1', 'c1', 12, 1, '2026-10-01', 0, 1);`);
}

const memoObjects = (conn: ReturnType<typeof nodeConnection>) =>
  conn.raw
    .prepare("SELECT name FROM sqlite_master WHERE name IN ('memos', 'idx_memos_updated')")
    .all();

describe('memos removed (v10, D-045)', () => {
  it('v9 → v10 drops the memos table and its memos, and keeps everything else', async () => {
    const { dir, file } = tempDbFile();
    const conn = nodeConnection(file);
    v8Base(conn);
    conn.raw.exec(V9_MEMOS);
    conn.raw.exec(`INSERT INTO memos (id, body, created_at, updated_at) VALUES ('m1', 'Hi', 1, 1);
      PRAGMA user_version = 9;`);

    expect(await migrateDatabase(conn, logger)).toMatchObject({ from: 9, to: SCHEMA_VERSION });
    expect(SCHEMA_VERSION).toBe(10);
    expect(memoObjects(conn)).toEqual([]);
    expect(conn.raw.prepare('SELECT title FROM counters').get()).toEqual({ title: 'Reading' });
    expect(conn.raw.prepare('SELECT value FROM entries').get()).toEqual({ value: 12 });
    await conn.close();
    const reopened = await openTestDb({ dir, file });
    await reopened.dispose();
  });

  it('v8 → v10 never creates the memos table', async () => {
    const { file } = tempDbFile();
    const conn = nodeConnection(file);
    v8Base(conn);
    conn.raw.exec('PRAGMA user_version = 8;');
    expect(await migrateDatabase(conn, logger)).toMatchObject({ from: 8, to: SCHEMA_VERSION });
    expect(memoObjects(conn)).toEqual([]);
    expect(conn.raw.prepare('SELECT value FROM entries').get()).toEqual({ value: 12 });
    await conn.close();
  });

  it('a new database has no memos table', async () => {
    const db = await openTestDb();
    const rows = await db.read.all("SELECT name FROM sqlite_master WHERE name = 'memos'");
    expect(rows).toEqual([]);
    await db.dispose();
  });
});
