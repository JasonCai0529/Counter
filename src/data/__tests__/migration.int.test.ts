import Database from 'better-sqlite3';

import { localDateOf } from '../../domain/period/calendarDate';
import { logger } from '../../platform/logging/logger';
import { SCHEMA_VERSION } from '../database/schema';
import { migrateDatabase } from '../migrations/migrate';
import { LEGACY_UNTITLED } from '../migrations/v3ToV4';
import { getDashboard } from '../queries/dashboardQueries';
import { buildV0, buildV3, ms } from './fixtures';
import { nodeConnection, openTestDb, tempDbFile } from './nodeSqlite';

const version = (file: string) => {
  const db = new Database(file);
  const v = db.pragma('user_version', { simple: true });
  db.close();
  return v;
};

describe('fresh install', () => {
  it('creates the current schema and is idempotent', async () => {
    const db = await openTestDb();
    expect(version(db.file)).toBe(SCHEMA_VERSION);
    const again = await migrateDatabase(db.writeConnection, logger);
    expect(again).toMatchObject({ from: SCHEMA_VERSION, to: SCHEMA_VERSION, created: false });
    await db.dispose();
  });
});

describe('V3 → V4 fixtures', () => {
  const anchor = ms(2026, 9, 1, 9);
  const tasks = [
    {
      id: 'lx1-tap',
      title: 'Gym',
      mode: 'tap' as const,
      target: 3,
      unit: 'sessions',
      anchor,
      created_at: anchor,
    },
    {
      id: 'lx2-amt',
      title: '  Study  ',
      mode: 'amount' as const,
      target: 120,
      unit: 'min',
      period: 'weekly' as const,
      anchor: anchor + 1000,
      created_at: anchor + 1000,
    },
    {
      id: 'lx3-none',
      title: 'Reading',
      mode: 'tap' as const,
      target: null,
      unit: '',
      anchor: anchor + 2000,
      created_at: anchor + 2000,
    },
    {
      id: 'lx4-blank',
      title: '   ',
      mode: 'tap' as const,
      target: 5,
      unit: '',
      period: 'monthly' as const,
      anchor: anchor + 3000,
      created_at: anchor + 3000,
    },
  ];
  const entries = [
    {
      id: 'e1',
      task_id: 'lx1-tap',
      value: 1,
      logged_at: ms(2026, 9, 1, 10),
      local_date: '2026-09-01',
    },
    {
      id: 'e2',
      task_id: 'lx1-tap',
      value: 1,
      logged_at: ms(2026, 9, 2, 10),
      local_date: '2026-09-02',
    },
    {
      id: 'e3',
      task_id: 'lx2-amt',
      value: 45.5,
      logged_at: ms(2026, 9, 3, 10),
      local_date: '2026-09-03',
    },
    {
      id: 'e4',
      task_id: 'lx2-amt',
      value: 30,
      logged_at: ms(2026, 9, 20, 10),
      local_date: '2026-09-20',
    },
    {
      id: 'e5',
      task_id: 'lx3-none',
      value: 1,
      logged_at: ms(2026, 9, 4, 23, 50),
      local_date: '2026-09-04',
    },
    { id: 'e6', task_id: null, value: 1, logged_at: ms(2026, 8, 1), local_date: '2026-08-01' },
    {
      id: 'e7',
      task_id: 'lx4-blank',
      value: -2,
      logged_at: ms(2026, 9, 5),
      local_date: '2026-09-05',
    },
    {
      id: 'e8',
      task_id: 'lx4-blank',
      value: 4,
      logged_at: ms(2026, 9, 5),
      local_date: '2026-09-05',
    },
  ];

  it('preserves ids, totals, titles, anchors, order and parks the global reward', async () => {
    const paths = tempDbFile();
    buildV3(paths.file, {
      tasks,
      entries,
      media: {
        kind: 'video',
        uri: 'file:///var/mobile/Containers/Data/Application/X/Documents/ceremony/clip.mp4',
        name: 'clip.mp4',
        bytes: 1000,
        duration_ms: 4000,
      },
    });
    const db = await openTestDb(paths);
    expect(version(db.file)).toBe(SCHEMA_VERSION);

    const counters = await db.read.all<{
      id: string;
      title: string;
      mode: string;
      target: number | null;
      period: string;
      anchor_date: string;
      status: string;
      sort_order: number;
    }>(
      'SELECT id, title, mode, target, period, anchor_date, status, sort_order FROM counters ORDER BY sort_order',
    );
    // Prototype showed newest first; that order is kept.
    expect(counters.map((c) => c.id)).toEqual(['lx4-blank', 'lx3-none', 'lx2-amt', 'lx1-tap']);
    expect(counters.find((c) => c.id === 'lx4-blank')!.title).toBe(LEGACY_UNTITLED);
    expect(counters.find((c) => c.id === 'lx2-amt')!).toMatchObject({
      title: 'Study',
      period: 'weekly',
      target: 120,
    });
    expect(counters.find((c) => c.id === 'lx3-none')!.target).toBeNull();
    expect(counters.every((c) => c.status === 'active')).toBe(true);
    expect(counters.every((c) => c.anchor_date === localDateOf(anchor))).toBe(true);

    const totals = await db.read.all<{ counter_id: string; t: number; n: number }>(
      'SELECT counter_id, SUM(value) AS t, COUNT(*) AS n FROM entries GROUP BY counter_id ORDER BY counter_id',
    );
    expect(totals).toEqual([
      { counter_id: 'lx1-tap', t: 2, n: 2 },
      { counter_id: 'lx2-amt', t: 75.5, n: 2 },
      { counter_id: 'lx3-none', t: 1, n: 1 },
      { counter_id: 'lx4-blank', t: 4, n: 1 },
    ]);
    const e5 = await db.read.get<{
      local_date: string;
      created_at: number;
      logged_at: number;
      note: null;
    }>("SELECT local_date, created_at, logged_at, note FROM entries WHERE id = 'e5'");
    expect(e5).toMatchObject({ local_date: '2026-09-04', note: null });
    expect(e5!.created_at).toBe(e5!.logged_at);
    // Orphan (NULL task) and non-positive rows are not carried over.
    expect(await db.read.get("SELECT id FROM entries WHERE id IN ('e6','e7')")).toBeNull();

    const legacy = await db.read.all<{ kind: string }>('SELECT kind FROM legacy_global_reward');
    expect(legacy).toEqual([{ kind: 'video' }]);
    expect(
      await db.read.get(
        "SELECT name FROM sqlite_master WHERE name IN ('tasks','media','legacy_entries','legacy_tasks')",
      ),
    ).toBeNull();

    const dash = await getDashboard(db.read, '2026-09-04');
    expect(dash.counters.find((c) => c.counter.id === 'lx3-none')!.fraction).toBeNull();
    await db.dispose();
  });

  it('handles an empty v3 database', async () => {
    const paths = tempDbFile();
    buildV3(paths.file, {});
    const db = await openTestDb(paths);
    expect(version(db.file)).toBe(SCHEMA_VERSION);
    expect(await db.read.get<{ n: number }>('SELECT COUNT(*) AS n FROM counters')).toEqual({
      n: 0,
    });
    await db.dispose();
  });

  it('handles a large multi-period history', async () => {
    const paths = tempDbFile();
    const many = Array.from({ length: 3000 }, (_, i) => {
      const t = ms(2025, 1, 1, 8) + i * 3 * 3_600_000;
      return {
        id: `m${String(i).padStart(5, '0')}`,
        task_id: 'lx1-tap',
        value: 1,
        logged_at: t,
        local_date: localDateOf(t),
      };
    });
    buildV3(paths.file, { tasks: [tasks[0]!], entries: many });
    const db = await openTestDb(paths);
    expect(
      await db.read.get<{ n: number; t: number }>(
        'SELECT COUNT(*) AS n, SUM(value) AS t FROM entries',
      ),
    ).toEqual({ n: 3000, t: 3000 });
    await db.dispose();
  });

  it('does not advance the version and keeps v3 data when the migration fails', async () => {
    const paths = tempDbFile();
    buildV3(paths.file, { tasks, entries });
    // Corrupt the fixture so the v4 insert hits a constraint mid-migration:
    // an entries id collision inside the legacy table is impossible, so force
    // a NOT NULL failure via a task with a NULL mode column instead.
    const raw = new Database(paths.file);
    raw.exec('CREATE TABLE counters (id TEXT PRIMARY KEY);'); // name clash → CREATE TABLE IF NOT EXISTS keeps wrong shape
    raw.close();
    const conn = nodeConnection(paths.file);
    await expect(migrateDatabase(conn, logger)).rejects.toMatchObject({
      code: 'db_migration_failed',
    });
    await conn.close();
    expect(version(paths.file)).toBe(3);
    const check = new Database(paths.file);
    expect(check.prepare('SELECT COUNT(*) AS n FROM tasks').get()).toEqual({ n: 4 });
    expect(check.prepare('SELECT COUNT(*) AS n FROM entries').get()).toEqual({ n: 8 });
    check.close();
  });

  it('re-running initialization never duplicates data', async () => {
    const paths = tempDbFile();
    buildV3(paths.file, { tasks, entries });
    const db = await openTestDb(paths);
    const again = await db.reopen();
    const third = await again.reopen();
    expect(await third.read.get<{ n: number }>('SELECT COUNT(*) AS n FROM entries')).toEqual({
      n: 6,
    });
    expect(await third.read.get<{ n: number }>('SELECT COUNT(*) AS n FROM counters')).toEqual({
      n: 4,
    });
    await third.dispose();
  });

  it('refuses a database from a newer app version without touching it', async () => {
    const paths = tempDbFile();
    const raw = new Database(paths.file);
    raw.exec('CREATE TABLE future (x); PRAGMA user_version = 99;');
    raw.close();
    const conn = nodeConnection(paths.file);
    await expect(migrateDatabase(conn, logger)).rejects.toMatchObject({ code: 'db_too_new' });
    await conn.close();
    expect(version(paths.file)).toBe(99);
  });
});

describe('legacy v0 database', () => {
  it('walks v0 → current; pre-v1 global entries are unreachable and dropped', async () => {
    const paths = tempDbFile();
    buildV0(paths.file, [
      { id: 'old', value: 3, logged_at: ms(2026, 1, 1), local_date: '2026-01-01' },
    ]);
    const db = await openTestDb(paths);
    expect(version(db.file)).toBe(SCHEMA_VERSION);
    expect(await db.read.get<{ n: number }>('SELECT COUNT(*) AS n FROM entries')).toEqual({ n: 0 });
    await db.dispose();
  });
});
