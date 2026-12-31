import { logger } from '../../platform/logging/logger';
import type { CounterReward } from '../../domain/reward/types';
import {
  SCHEMA_V4,
  SCHEMA_V5_STEP,
  SCHEMA_V6_STEP,
  SCHEMA_V7_STEP,
  SCHEMA_V8_STEP,
  SCHEMA_V10_STEP,
  SCHEMA_V11_STEP,
  SCHEMA_V12_STEP,
  SCHEMA_VERSION,
} from '../database/schema';
import { migrateDatabase } from '../migrations/migrate';
import { getCounterDetail } from '../queries/counterQueries';
import { createCounter } from '../repositories/counterRepository';
import { getRewardTx, saveReward, setRewardClip } from '../repositories/rewardRepository';
import { ms } from './fixtures';
import { nodeConnection, openTestDb, tempDbFile, type TestDb } from './nodeSqlite';

// The part of a sound reward that plays (D-057).
const T0 = ms(2026, 12, 30, 9);
let db: TestDb;
beforeEach(async () => {
  db = await openTestDb();
});
afterEach(async () => {
  await db.dispose();
});

const counter = () =>
  createCounter(db, { title: 'Run', mode: 'tap', target: 3, unit: '', period: 'daily' }, T0);

const sound = (counterId: string, over: Partial<CounterReward> = {}): CounterReward => ({
  counterId,
  kind: 'audio',
  relativePath: `counters/${counterId}/reward/a.m4a`,
  originalName: 'Anthem.m4a',
  bytes: 4_000_000,
  durationMs: 192_000,
  clip: { startMs: 84_000, lengthMs: 30_000 },
  addedAt: T0,
  updatedAt: T0,
  ...over,
});

describe('sound reward clips', () => {
  it('saves and reads back the part that plays', async () => {
    const c = await counter();
    await saveReward(db, sound(c.id));
    const detail = await getCounterDetail(db.read, c.id, '2026-12-30');
    expect(detail?.reward?.clip).toEqual({ startMs: 84_000, lengthMs: 30_000 });
  });

  it('changes the part, or goes back to the whole sound, without touching the file', async () => {
    const c = await counter();
    await saveReward(db, sound(c.id));
    await setRewardClip(db, c.id, { startMs: 0, lengthMs: 15_000 }, T0 + 1);
    let reward = await getRewardTx(db.read, c.id);
    expect(reward).toMatchObject({
      clip: { startMs: 0, lengthMs: 15_000 },
      relativePath: `counters/${c.id}/reward/a.m4a`,
      updatedAt: T0 + 1,
    });
    await setRewardClip(db, c.id, null, T0 + 2);
    reward = await getRewardTx(db.read, c.id);
    expect(reward?.clip).toBeNull();
  });

  it('replacing a sound replaces its clip too', async () => {
    const c = await counter();
    await saveReward(db, sound(c.id));
    await saveReward(db, sound(c.id, { relativePath: 'b.m4a', clip: null }));
    expect((await getRewardTx(db.read, c.id))?.clip).toBeNull();
  });

  it('never gives a video a clip, and only sounds can be trimmed', async () => {
    const c = await counter();
    await saveReward(db, sound(c.id, { kind: 'video', relativePath: 'v.mp4' }));
    expect((await getRewardTx(db.read, c.id))?.clip).toBeNull();
    await expect(setRewardClip(db, c.id, { startMs: 0, lengthMs: 15_000 })).rejects.toMatchObject({
      code: 'validation',
    });
  });

  it('rejects a clip that starts before the sound', async () => {
    const c = await counter();
    await expect(
      saveReward(db, sound(c.id, { clip: { startMs: -1, lengthMs: 15_000 } })),
      // By code: jest's toThrow misses better-sqlite3 errors when a worker runs several files.
    ).rejects.toMatchObject({ code: 'SQLITE_CONSTRAINT_CHECK' });
    expect((await getCounterDetail(db.read, c.id, '2026-12-30'))?.reward).toBeNull();
  });
});

describe('v12 → v13 migration', () => {
  it('keeps existing rewards, playing their whole sound', async () => {
    const { file } = tempDbFile();
    const conn = nodeConnection(file);
    for (const step of [
      SCHEMA_V4,
      SCHEMA_V5_STEP,
      SCHEMA_V6_STEP,
      SCHEMA_V7_STEP,
      SCHEMA_V8_STEP,
      SCHEMA_V10_STEP,
      SCHEMA_V11_STEP,
      SCHEMA_V12_STEP,
    ])
      conn.raw.exec(step);
    conn.raw
      .exec(`INSERT INTO counters (id, title, mode, target, unit, period, anchor_date, created_at, updated_at)
      VALUES ('c1', 'Run', 'tap', 3, '', 'daily', '2026-12-01', 1, 1);
      INSERT INTO counter_rewards (counter_id, kind, relative_path, original_name, bytes, duration_ms, added_at, updated_at)
      VALUES ('c1', 'audio', 'counters/c1/reward/a.m4a', 'Cheer.m4a', 100, 12000, 1, 1);
      PRAGMA user_version = 12;`);
    expect(await migrateDatabase(conn, logger)).toMatchObject({ from: 12, to: SCHEMA_VERSION });
    expect(
      conn.raw.prepare('SELECT original_name, clip_start_ms, clip_ms FROM counter_rewards').get(),
    ).toEqual({ original_name: 'Cheer.m4a', clip_start_ms: null, clip_ms: null });
    expect(conn.raw.pragma('user_version', { simple: true })).toBe(13);
    await conn.close();
  });
});
