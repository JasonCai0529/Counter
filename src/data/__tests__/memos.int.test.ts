import { logger } from '../../platform/logging/logger';
import { validateStagedDatabase } from '../backup/restoreChecks';
import {
  SCHEMA_V4,
  SCHEMA_V5_STEP,
  SCHEMA_V6_STEP,
  SCHEMA_V7_STEP,
  SCHEMA_V8_STEP,
  SCHEMA_VERSION,
} from '../database/schema';
import { migrateDatabase } from '../migrations/migrate';
import { createCounter, deleteAllCounterData } from '../repositories/counterRepository';
import { deleteMemo, listMemos, loadMemo, saveMemo } from '../repositories/memoRepository';
import { nodeConnection, openTestDb, type TestDb, tempDbFile } from './nodeSqlite';

const T0 = 1_780_000_000_000;
let db: TestDb;

beforeEach(async () => {
  db = await openTestDb();
});
afterEach(async () => {
  await db.dispose();
});

describe('memos (D-042)', () => {
  it('creates on the first words, rewrites after, and lists newest edit first', async () => {
    const a = await saveMemo(db, { id: 'm1', body: 'Groceries\nMilk' }, T0);
    expect(a).toMatchObject({ id: 'm1', createdAt: T0, updatedAt: T0 });
    await saveMemo(db, { id: 'm2', body: 'Ideas' }, T0 + 1);
    expect((await listMemos(db.read)).map((m) => m.id)).toEqual(['m2', 'm1']);

    await saveMemo(db, { id: 'm1', body: 'Groceries\nMilk\nEggs' }, T0 + 2);
    expect((await listMemos(db.read)).map((m) => m.id)).toEqual(['m1', 'm2']);
    expect((await loadMemo(db.read, 'm1'))?.body).toBe('Groceries\nMilk\nEggs');
  });

  it('keeps the place of a memo whose text did not change', async () => {
    await saveMemo(db, { id: 'm1', body: 'One' }, T0);
    const same = await saveMemo(db, { id: 'm1', body: 'One' }, T0 + 50);
    expect(same?.updatedAt).toBe(T0);
  });

  it('keeps nothing that is empty, and erasing everything removes it', async () => {
    expect(await saveMemo(db, { id: 'm1', body: '  \n ' }, T0)).toBeNull();
    expect(await listMemos(db.read)).toEqual([]);
    await saveMemo(db, { id: 'm1', body: 'Draft' }, T0);
    expect(await saveMemo(db, { id: 'm1', body: '' }, T0 + 1)).toBeNull();
    expect(await loadMemo(db.read, 'm1')).toBeNull();
  });

  it('refuses a memo past the limit and deletes on request', async () => {
    await expect(saveMemo(db, { id: 'm1', body: 'x'.repeat(20_001) }, T0)).rejects.toMatchObject({
      code: 'validation',
    });
    await saveMemo(db, { id: 'm1', body: 'Keep' }, T0);
    expect(await deleteMemo(db, 'm1')).toEqual({ deleted: true });
    expect(await deleteMemo(db, 'm1')).toEqual({ deleted: false });
  });

  it('goes with everything else when all data is deleted', async () => {
    await createCounter(
      db,
      { title: 'Gym', mode: 'tap', target: 3, unit: '', period: 'daily' },
      T0,
    );
    await saveMemo(db, { id: 'm1', body: 'Note' }, T0);
    await deleteAllCounterData(db);
    expect(await listMemos(db.read)).toEqual([]);
  });

  it('is part of what a restore must hold', async () => {
    await saveMemo(db, { id: 'm1', body: 'Note' }, T0);
    expect(await validateStagedDatabase(db.read)).toMatchObject({ ok: true });
    await db.writeConnection.exec('DROP TABLE memos');
    expect(await validateStagedDatabase(db.read)).toMatchObject({ ok: false });
  });
});

describe('v8 → v9 migration', () => {
  it('adds memos and leaves everything else as it was', async () => {
    const { dir, file } = tempDbFile();
    const conn = nodeConnection(file);
    conn.raw.exec(SCHEMA_V4);
    conn.raw.exec(SCHEMA_V5_STEP);
    conn.raw.exec(SCHEMA_V6_STEP);
    conn.raw.exec(SCHEMA_V7_STEP);
    conn.raw.exec(SCHEMA_V8_STEP);
    conn.raw
      .exec(`INSERT INTO counters (id, title, mode, target, unit, period, anchor_date, created_at, updated_at)
      VALUES ('c1', 'Reading', 'tap', 3, '', 'daily', '2026-10-01', 1, 1);
      PRAGMA user_version = 8;`);
    expect(await migrateDatabase(conn, logger)).toMatchObject({ from: 8, to: SCHEMA_VERSION });
    expect(conn.raw.prepare('SELECT COUNT(*) AS n FROM memos').get()).toEqual({ n: 0 });
    expect(conn.raw.prepare('SELECT title FROM counters').get()).toEqual({ title: 'Reading' });
    await conn.close();
    const reopened = await openTestDb({ dir, file });
    await reopened.dispose();
  });
});
