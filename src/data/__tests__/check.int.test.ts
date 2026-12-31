import { logger } from '../../platform/logging/logger';
import { validateStagedDatabase } from '../backup/restoreChecks';
import {
  SCHEMA_V4,
  SCHEMA_V5_STEP,
  SCHEMA_V6_STEP,
  SCHEMA_V7_STEP,
  SCHEMA_VERSION,
} from '../database/schema';
import { migrateDatabase } from '../migrations/migrate';
import { getCounterDetail } from '../queries/counterQueries';
import { getDashboard, getRecentActivity } from '../queries/dashboardQueries';
import { getTaskDay } from '../queries/taskQueries';
import { createCounter, updateCounter } from '../repositories/counterRepository';
import {
  deleteEntry,
  recordPastProgress,
  recordProgress,
  updateEntry,
} from '../repositories/progressRepository';
import { createTask, recordTaskProgress } from '../repositories/taskRepository';
import { ms } from './fixtures';
import { nodeConnection, openTestDb, type TestDb, tempDbFile } from './nodeSqlite';

const T0 = ms(2026, 11, 4, 9);
const TODAY = '2026-11-04';
const DAY = 86_400_000;
let db: TestDb;

beforeEach(async () => {
  db = await openTestDb();
});
afterEach(async () => {
  await db.dispose();
});

const paper = (period: 'daily' | 'weekly' | 'lifetime' = 'daily') =>
  createCounter(
    db,
    // Whatever the form sends, a check Counter asks for no number.
    {
      title: 'Write the paper',
      mode: 'amount',
      measure: 'check',
      target: 40,
      unit: 'pages',
      period,
    },
    T0 - DAY * 3,
  );

describe('check Counters (D-041)', () => {
  it('stores a done-or-not Counter as a Tap Counter with a target of 1 and no unit', async () => {
    const c = await paper();
    expect(c).toMatchObject({ mode: 'tap', goal: 'total', measure: 'check', target: 1, unit: '' });
    const row = await db.read.get('SELECT measure, checkoff FROM counters WHERE id = ?', [c.id]);
    expect(row).toEqual({ measure: 'count', checkoff: 1 });
  });

  it('completing is the one target crossing; a second completion that period is refused', async () => {
    const c = await paper();
    const done = await recordProgress(db, { counterId: c.id, value: 1 }, T0);
    expect(done).toMatchObject({ value: 1, before: 0, after: 1, ceremony: true });
    await expect(recordProgress(db, { counterId: c.id, value: 1 }, T0 + 1)).rejects.toMatchObject({
      code: 'validation',
    });
    expect((await getCounterDetail(db.read, c.id, TODAY))?.currentTotal).toBe(1);

    // A new day is a new chance; undo makes today open again.
    const tomorrow = await recordProgress(db, { counterId: c.id, value: 1 }, T0 + DAY);
    expect(tomorrow.ceremony).toBe(true);
    await deleteEntry(db, done.entryId);
    expect((await recordProgress(db, { counterId: c.id, value: 1 }, T0 + 2)).ceremony).toBe(true);
  });

  it('a one-time Counter is done once, ever', async () => {
    const c = await paper('lifetime');
    await recordProgress(db, { counterId: c.id, value: 1 }, T0);
    await expect(
      recordProgress(db, { counterId: c.id, value: 1 }, T0 + DAY * 40),
    ).rejects.toMatchObject({ code: 'validation' });
  });

  it('marks an earlier day done once, and never moves an entry onto a done day', async () => {
    const c = await paper();
    const past = await recordPastProgress(
      db,
      { counterId: c.id, localDate: '2026-11-02', value: 9 },
      T0,
    );
    expect(past.entryIds).toHaveLength(1);
    expect(past.after).toBe(1);
    await expect(
      recordPastProgress(db, { counterId: c.id, localDate: '2026-11-02', value: 1 }, T0),
    ).rejects.toMatchObject({ code: 'validation' });

    const today = await recordProgress(db, { counterId: c.id, value: 1 }, T0);
    await expect(
      updateEntry(db, { entryId: today.entryId, localDate: '2026-11-02' }, T0),
    ).rejects.toMatchObject({ code: 'validation' });
    const moved = await updateEntry(db, { entryId: today.entryId, localDate: '2026-11-03' }, T0);
    expect(moved.to).toBe('2026-11-03');
  });

  it('reads as a regular Counter on the Dashboard and keeps its measure through edits', async () => {
    const c = await paper();
    await recordProgress(db, { counterId: c.id, value: 1 }, T0);
    const dash = await getDashboard(db.read, TODAY);
    expect(dash.counters[0]).toMatchObject({ currentTotal: 1, fraction: 1, targetReached: true });
    const activity = await getRecentActivity(db.read);
    expect(activity.items[0]).toMatchObject({ measure: 'check', value: 1 });
    const renamed = await updateCounter(
      db,
      c.id,
      { title: 'Paper', mode: 'tap', measure: 'check', target: 1, unit: '', period: 'weekly' },
      T0,
    );
    expect(renamed).toMatchObject({ title: 'Paper', measure: 'check', period: 'weekly' });
    // Its history means "done": it can't turn into a number Counter.
    await expect(
      updateCounter(
        db,
        c.id,
        { title: 'Paper', mode: 'tap', target: 3, unit: '', period: 'weekly' },
        T0,
      ),
    ).rejects.toMatchObject({ code: 'mode_locked' });
  });
});

describe('check tasks (D-041)', () => {
  it('a standalone check task is done with one tap, once', async () => {
    const t = await createTask(
      db,
      TODAY,
      { title: 'Call home', target: null, unit: 'calls', counterId: null, checkoff: true },
      T0,
    );
    expect(t).toMatchObject({ checkoff: true, target: 1, unit: '' });
    const r = await recordTaskProgress(db, { taskId: t.id, value: 5 }, T0 + 1);
    expect(r).toMatchObject({ value: 1, completed: true });
    await expect(recordTaskProgress(db, { taskId: t.id, value: 1 }, T0 + 2)).rejects.toMatchObject({
      code: 'validation',
    });
    const day = await getTaskDay(db.read, TODAY);
    expect(day.tasks[0]).toMatchObject({ done: true, progress: 1 });
  });

  it('a task linked to a check Counter is done when the Counter is', async () => {
    const c = await paper();
    await createTask(
      db,
      TODAY,
      { title: 'Paper', target: null, unit: '', counterId: c.id, checkoff: true },
      T0,
    );
    let day = await getTaskDay(db.read, TODAY);
    expect(day.tasks[0]).toMatchObject({ done: false, counter: { measure: 'check' } });
    await recordProgress(db, { counterId: c.id, value: 1 }, T0 + 1);
    day = await getTaskDay(db.read, TODAY);
    expect(day.tasks[0]).toMatchObject({ done: true });
  });
});

describe('v7 → v8 migration', () => {
  it('adds the check flags and leaves every Counter and task as it was', async () => {
    const { dir, file } = tempDbFile();
    const conn = nodeConnection(file);
    conn.raw.exec(SCHEMA_V4);
    conn.raw.exec(SCHEMA_V5_STEP);
    conn.raw.exec(SCHEMA_V6_STEP);
    conn.raw.exec(SCHEMA_V7_STEP);
    conn.raw
      .exec(`INSERT INTO counters (id, title, mode, target, unit, period, anchor_date, created_at, updated_at)
      VALUES ('c1', 'Reading', 'tap', 1, '', 'daily', '2026-10-01', 1, 1);
      INSERT INTO entries (id, counter_id, value, logged_at, local_date, timezone_offset_minutes, created_at)
      VALUES ('e1', 'c1', 1, 1, '2026-10-01', 0, 1);
      INSERT INTO day_tasks (id, local_date, title, target, unit, created_at, updated_at)
      VALUES ('t1', '2026-10-01', 'Pages', 1, '', 1, 1);
      PRAGMA user_version = 7;`);
    expect(await migrateDatabase(conn, logger)).toMatchObject({ from: 7, to: SCHEMA_VERSION });
    // A Tap Counter that happens to have a target of 1 stays a number Counter.
    expect(conn.raw.prepare('SELECT measure, checkoff FROM counters').get()).toEqual({
      measure: 'count',
      checkoff: 0,
    });
    expect(conn.raw.prepare('SELECT checkoff FROM day_tasks').get()).toEqual({ checkoff: 0 });
    expect(conn.raw.prepare('SELECT value FROM entries').get()).toEqual({ value: 1 });
    await conn.close();
    const reopened = await openTestDb({ dir, file });
    await reopened.dispose();
  });

  it('restore refuses a check Counter that isn’t a Tap Counter with a target of 1', async () => {
    const c = await paper();
    await db.writeConnection.run('UPDATE counters SET target = 5 WHERE id = ?', [c.id]);
    expect(await validateStagedDatabase(db.read)).toMatchObject({ ok: false });
  });
});
