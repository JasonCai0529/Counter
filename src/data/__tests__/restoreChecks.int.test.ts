import { createCounter } from '../repositories/counterRepository';
import { recordProgress } from '../repositories/progressRepository';
import { saveReward } from '../repositories/rewardRepository';
import { validateStagedDatabase } from '../backup/restoreChecks';
import { ms } from './fixtures';
import { openTestDb, type TestDb } from './nodeSqlite';

let db: TestDb;
beforeEach(async () => {
  db = await openTestDb();
});
afterEach(async () => {
  await db.dispose();
});
const T0 = ms(2026, 10, 1, 9);

describe('restore validation', () => {
  it('accepts a healthy database and reports counts and reward paths', async () => {
    const c = await createCounter(
      db,
      { title: 'Gym', mode: 'tap', target: 3, unit: '', period: 'daily' },
      T0,
    );
    await recordProgress(db, { counterId: c.id, value: 1 }, T0);
    await saveReward(db, {
      counterId: c.id,
      kind: 'video',
      relativePath: `counters/${c.id}/reward/abc-1.mp4`,
      originalName: 'x',
      bytes: 1,
      durationMs: 1,
      clip: null,
      addedAt: 1,
      updatedAt: 1,
    });
    const res = await validateStagedDatabase(db.read);
    expect(res).toMatchObject({ ok: true, counts: { counters: 1, entries: 1, rewards: 1 } });
  });

  it('rejects path traversal in reward references', async () => {
    const c = await createCounter(
      db,
      { title: 'Gym', mode: 'tap', target: 3, unit: '', period: 'daily' },
      T0,
    );
    await saveReward(db, {
      counterId: c.id,
      kind: 'video',
      relativePath: '../../Library/evil.mp4',
      originalName: 'x',
      bytes: 1,
      durationMs: 1,
      clip: null,
      addedAt: 1,
      updatedAt: 1,
    });
    expect(await validateStagedDatabase(db.read)).toMatchObject({ ok: false });
  });

  it('rejects a reward path that points at another Counter', async () => {
    const a = await createCounter(
      db,
      { title: 'A', mode: 'tap', target: null, unit: '', period: 'daily' },
      T0,
    );
    const b = await createCounter(
      db,
      { title: 'B', mode: 'tap', target: null, unit: '', period: 'daily' },
      T0,
    );
    await saveReward(db, {
      counterId: a.id,
      kind: 'audio',
      relativePath: `counters/${b.id}/reward/x.m4a`,
      originalName: 'x',
      bytes: 1,
      durationMs: 1,
      clip: null,
      addedAt: 1,
      updatedAt: 1,
    });
    expect(await validateStagedDatabase(db.read)).toMatchObject({ ok: false });
  });

  it('rejects databases missing required tables', async () => {
    await db.writeConnection.exec('DROP TABLE counter_reminders');
    expect(await validateStagedDatabase(db.read)).toMatchObject({ ok: false });
  });

  it('rejects domain-invalid rows smuggled past constraints', async () => {
    await db.writeConnection.exec(`
      CREATE TABLE counters2 AS SELECT * FROM counters;
      DROP TABLE counter_rewards; DROP TABLE counter_reminders; DROP TABLE entries; DROP TABLE counters;
      CREATE TABLE counters (id TEXT PRIMARY KEY, title TEXT, mode TEXT, goal TEXT DEFAULT 'total', target REAL, unit TEXT, period TEXT, anchor_date TEXT, status TEXT, sort_order INTEGER, created_at INTEGER, updated_at INTEGER, completed_at INTEGER, archived_at INTEGER, measure TEXT DEFAULT 'count', timer_started_at INTEGER, checkoff INTEGER DEFAULT 0);
      CREATE TABLE entries (id TEXT PRIMARY KEY, counter_id TEXT, value REAL, note TEXT, logged_at INTEGER, local_date TEXT, timezone_offset_minutes INTEGER, created_at INTEGER);
      CREATE TABLE counter_rewards (counter_id TEXT PRIMARY KEY, kind TEXT, relative_path TEXT, original_name TEXT, bytes INTEGER, duration_ms INTEGER, added_at INTEGER, updated_at INTEGER);
      CREATE TABLE counter_reminders (counter_id TEXT PRIMARY KEY, enabled INTEGER, time_minutes INTEGER, created_at INTEGER, updated_at INTEGER);
      INSERT INTO counters VALUES ('c1','Ok','tap','total',NULL,'','daily','2026-10-01','active',0,1,1,NULL,NULL,'count',NULL,0);
      INSERT INTO entries VALUES ('e1','c1',-5,NULL,1,'2026-10-01',0,1);
    `);
    expect(await validateStagedDatabase(db.read)).toMatchObject({
      ok: false,
      reason: expect.stringContaining('can’t use'),
    });
  });

  it('rejects a timer that isn’t an Amount Counter', async () => {
    await db.writeConnection.exec(`
      DROP TABLE counter_rewards; DROP TABLE counter_reminders; DROP TABLE entries; DROP TABLE counters;
      CREATE TABLE counters (id TEXT PRIMARY KEY, title TEXT, mode TEXT, goal TEXT, target REAL, unit TEXT, period TEXT, anchor_date TEXT, status TEXT, sort_order INTEGER, created_at INTEGER, updated_at INTEGER, completed_at INTEGER, archived_at INTEGER, measure TEXT DEFAULT 'count', timer_started_at INTEGER, checkoff INTEGER DEFAULT 0);
      CREATE TABLE entries (id TEXT PRIMARY KEY, counter_id TEXT, value REAL, note TEXT, logged_at INTEGER, local_date TEXT, timezone_offset_minutes INTEGER, created_at INTEGER);
      CREATE TABLE counter_rewards (counter_id TEXT PRIMARY KEY, kind TEXT, relative_path TEXT, original_name TEXT, bytes INTEGER, duration_ms INTEGER, added_at INTEGER, updated_at INTEGER);
      CREATE TABLE counter_reminders (counter_id TEXT PRIMARY KEY, enabled INTEGER, time_minutes INTEGER, created_at INTEGER, updated_at INTEGER);
      INSERT INTO counters VALUES ('c1','Ok','tap','total',NULL,'min','daily','2026-10-01','active',0,1,1,NULL,NULL,'time',NULL,0);
    `);
    expect(await validateStagedDatabase(db.read)).toMatchObject({ ok: false });
  });

  it('rejects an in-one-go Counter without a target or in Tap mode', async () => {
    await db.writeConnection.exec(`
      DROP TABLE counter_rewards; DROP TABLE counter_reminders; DROP TABLE entries; DROP TABLE counters;
      CREATE TABLE counters (id TEXT PRIMARY KEY, title TEXT, mode TEXT, goal TEXT, target REAL, unit TEXT, period TEXT, anchor_date TEXT, status TEXT, sort_order INTEGER, created_at INTEGER, updated_at INTEGER, completed_at INTEGER, archived_at INTEGER, measure TEXT DEFAULT 'count', timer_started_at INTEGER, checkoff INTEGER DEFAULT 0);
      CREATE TABLE entries (id TEXT PRIMARY KEY, counter_id TEXT, value REAL, note TEXT, logged_at INTEGER, local_date TEXT, timezone_offset_minutes INTEGER, created_at INTEGER);
      CREATE TABLE counter_rewards (counter_id TEXT PRIMARY KEY, kind TEXT, relative_path TEXT, original_name TEXT, bytes INTEGER, duration_ms INTEGER, added_at INTEGER, updated_at INTEGER);
      CREATE TABLE counter_reminders (counter_id TEXT PRIMARY KEY, enabled INTEGER, time_minutes INTEGER, created_at INTEGER, updated_at INTEGER);
      INSERT INTO counters VALUES ('c1','Ok','tap','single',10,'','daily','2026-10-01','active',0,1,1,NULL,NULL,'count',NULL,0);
    `);
    expect(await validateStagedDatabase(db.read)).toMatchObject({ ok: false });
  });
});
