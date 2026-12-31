import { logger } from '../../platform/logging/logger';
import {
  SCHEMA_V4,
  SCHEMA_V5_STEP,
  SCHEMA_V6_STEP,
  SCHEMA_V7_STEP,
  SCHEMA_V8_STEP,
  SCHEMA_V10_STEP,
  SCHEMA_V11_STEP,
  SCHEMA_VERSION,
} from '../database/schema';
import { migrateDatabase } from '../migrations/migrate';
import { getTaskDay, getTaskHistory, getUpcomingDays } from '../queries/taskQueries';
import { createCounter } from '../repositories/counterRepository';
import { recordProgress } from '../repositories/progressRepository';
import {
  copyTaskList,
  createTask,
  deleteTask,
  planRoutines,
  recordTaskProgress,
  routinesDue,
  updateTask,
} from '../repositories/taskRepository';
import { ms } from './fixtures';
import { nodeConnection, openTestDb, tempDbFile, type TestDb } from './nodeSqlite';

// Planning ahead, tasks that take several days, and repeats that stop (D-051).
const DAY = 86_400_000;
const T0 = ms(2026, 11, 4, 9);
const D0 = '2026-11-04';
const D1 = '2026-11-05';
const D2 = '2026-11-06';
const D3 = '2026-11-07';
const D6 = '2026-11-10';
const D7 = '2026-11-11';
let db: TestDb;

beforeEach(async () => {
  db = await openTestDb();
});
afterEach(async () => {
  await db.dispose();
});

const draft = (title: string, target = 1, unit = '', counterId: string | null = null) => ({
  title,
  target,
  unit,
  counterId,
});
const titles = async (date: string, today = D0) =>
  (await getTaskDay(db.read, date, today)).tasks.map((t) => t.task.title);
const open = async (date: string, now: number) => {
  if (await routinesDue(db.read, date)) await planRoutines(db, date, now);
  return getTaskDay(db.read, date);
};

describe('planning ahead', () => {
  it('a task for tomorrow waits there, and can be changed or removed before then', async () => {
    const t = await createTask(db, D1, draft('Dentist'), T0);
    expect(await titles(D0)).toEqual([]);
    expect(await titles(D1)).toEqual(['Dentist']);
    await updateTask(db, t.id, draft('Dentist at 3'), T0 + 1, { startDate: D2 });
    expect(await titles(D1)).toEqual([]);
    expect(await titles(D2)).toEqual(['Dentist at 3']);
    await deleteTask(db, t.id, T0 + 2);
    expect(await titles(D2)).toEqual([]);
  });

  it('can’t be logged before its day, and is logged as normal on it', async () => {
    const t = await createTask(db, D1, draft('Read', 30, 'pages'), T0);
    await expect(recordTaskProgress(db, { taskId: t.id, value: 5 }, T0)).rejects.toMatchObject({
      code: 'task_future',
    });
    await recordTaskProgress(db, { taskId: t.id, value: 30 }, T0 + DAY);
    expect((await getTaskDay(db.read, D1)).tasks[0]).toMatchObject({ progress: 30, done: true });
  });

  it('refuses earlier days and days past the horizon', async () => {
    await expect(createTask(db, '2026-11-03', draft('Late'), T0)).rejects.toMatchObject({
      code: 'task_past',
    });
    await expect(createTask(db, '2027-11-05', draft('Far'), T0)).rejects.toMatchObject({
      code: 'validation',
    });
  });

  it('upcoming lists tomorrow always, then days where something starts', async () => {
    await createTask(db, D3, draft('Trip'), T0);
    await createTask(db, D2, draft('Pack', 1), T0, { endDate: D3 });
    await createTask(db, D0, draft('Study'), T0, { repeatDaily: true });
    const days = await getUpcomingDays(db.read, D0);
    expect(days).toEqual([
      { date: D1, titles: [], repeating: 1 },
      { date: D2, titles: ['Pack'], repeating: 1 },
      { date: D3, titles: ['Pack', 'Trip'], repeating: 1 },
    ]);
  });
});

describe('tasks that take several days', () => {
  it('is on every day of its run, with one total that builds up', async () => {
    const book = await createTask(db, D0, draft('Read the book', 300, 'pages'), T0, {
      endDate: D6,
    });
    await recordTaskProgress(db, { taskId: book.id, value: 40 }, T0);
    await recordTaskProgress(db, { taskId: book.id, value: 60 }, T0 + 2 * DAY);
    const day0 = await getTaskDay(db.read, D0);
    expect(day0.tasks[0]).toMatchObject({
      progress: 40,
      span: { day: 1, days: 7, endDate: D6 },
    });
    expect(day0.tasks[0]!.entries).toHaveLength(1);
    // Each day shows the run as of the end of that day.
    expect((await getTaskDay(db.read, D1)).tasks[0]).toMatchObject({ progress: 40 });
    expect((await getTaskDay(db.read, D2)).tasks[0]).toMatchObject({
      progress: 100,
      span: { day: 3, days: 7 },
    });
    expect(await titles(D6)).toEqual(['Read the book']);
    expect(await titles(D7)).toEqual([]);
    // After its last day it can't be logged or changed.
    await expect(
      recordTaskProgress(db, { taskId: book.id, value: 1 }, T0 + 7 * DAY),
    ).rejects.toMatchObject({ code: 'task_past' });
    await expect(
      updateTask(db, book.id, draft('Read', 300, 'pages'), T0 + 7 * DAY),
    ).rejects.toMatchObject({ code: 'task_past' });
  });

  it('linked to a Counter, counts that Counter across the run', async () => {
    const c = await createCounter(
      db,
      { title: 'Pages', mode: 'amount', target: null, unit: 'pages', period: 'daily' },
      T0 - DAY,
    );
    await recordProgress(db, { counterId: c.id, value: 15 }, T0 - DAY);
    await createTask(db, D0, draft('Book', 100, '', c.id), T0, { endDate: D2 });
    await recordProgress(db, { counterId: c.id, value: 20 }, T0);
    await recordProgress(db, { counterId: c.id, value: 30 }, T0 + DAY);
    await recordProgress(db, { counterId: c.id, value: 50 }, T0 + 3 * DAY);
    // The day before the run and the day after don't count.
    expect((await getTaskDay(db.read, D0)).tasks[0]!.progress).toBe(20);
    expect((await getTaskDay(db.read, D2)).tasks[0]!.progress).toBe(50);
  });

  it('under way, its start stays and its finish can move, but not before today', async () => {
    const t = await createTask(db, D0, draft('Paint fence', 4, 'panels'), T0, { endDate: D3 });
    const later = await updateTask(db, t.id, draft('Paint fence', 4, 'panels'), T0 + DAY, {
      startDate: D2,
      endDate: D6,
    });
    expect(later).toMatchObject({ localDate: D0, endDate: D6 });
    await expect(
      updateTask(db, t.id, draft('Paint fence', 4, 'panels'), T0 + 2 * DAY, { endDate: D1 }),
    ).rejects.toMatchObject({ code: 'validation' });
  });

  it('doesn’t repeat, and isn’t copied by “repeat a list”', async () => {
    await expect(
      createTask(db, D0, draft('Book'), T0, { endDate: D2, repeatDaily: true }),
    ).rejects.toMatchObject({ code: 'validation' });
    await createTask(db, D0, draft('Book'), T0, { endDate: D1 });
    await createTask(db, D0, draft('Laundry'), T0);
    const day = await open(D2, T0 + 2 * DAY);
    expect(day.previous).toEqual({ date: D0, count: 1 });
    const copied = await copyTaskList(db, D0, D2, T0 + 2 * DAY);
    expect(copied).toMatchObject({ copied: 1 });
    expect(await titles(D2, D2)).toEqual(['Laundry']);
  });

  it('puts every day of its run on the record', async () => {
    const t = await createTask(db, D0, draft('Book', 3), T0, { endDate: D2 });
    await recordTaskProgress(db, { taskId: t.id, value: 1 }, T0);
    await recordTaskProgress(db, { taskId: t.id, value: 2 }, T0 + 2 * DAY);
    const history = await getTaskHistory(db.read, D3);
    expect(history.map((h) => [h.date, h.summary.done, h.summary.total])).toEqual([
      [D2, 1, 1],
      [D1, 0, 1],
      [D0, 0, 1],
    ]);
  });

  it('counts toward each day’s limit', async () => {
    await createTask(db, D0, draft('Run'), T0, { endDate: D2 });
    for (let i = 0; i < 19; i += 1) await createTask(db, D1, draft(`T${i}`), T0);
    await expect(createTask(db, D1, draft('One more'), T0)).rejects.toMatchObject({
      code: 'task_limit',
    });
  });
});

describe('repeating tasks', () => {
  it('can start on a later day', async () => {
    await createTask(db, D2, draft('Stretch'), T0, { repeatDaily: true });
    expect(await titles(D1)).toEqual([]);
    expect(await titles(D2)).toEqual(['Stretch']);
    expect((await getTaskDay(db.read, D3, D0)).tasks[0]).toMatchObject({ preview: true });
    expect(await routinesDue(db.read, D1)).toBe(false);
    expect((await open(D3, T0 + 3 * DAY)).tasks.map((t) => t.task.title)).toEqual(['Stretch']);
  });

  it('stop on their last day', async () => {
    const t = await createTask(db, D0, draft('Stretch'), T0, {
      repeatDaily: true,
      repeatUntil: D1,
    });
    expect((await getTaskDay(db.read, D0)).tasks[0]!.repeatUntil).toBe(D1);
    expect((await open(D1, T0 + DAY)).tasks).toHaveLength(1);
    expect((await open(D2, T0 + 2 * DAY)).tasks).toEqual([]);
    expect(await getTaskDay(db.read, D2, D0)).toMatchObject({ tasks: [] });
    await expect(
      createTask(db, D0, draft('Bad'), T0, { repeatDaily: true, repeatUntil: '2026-11-03' }),
    ).rejects.toMatchObject({ code: 'validation' });
    expect(t.routineId).not.toBeNull();
  });

  it('show ahead as previews, never stored before the day', async () => {
    await createTask(db, D0, draft('Study', 60, 'min'), T0, { repeatDaily: true });
    await createTask(db, D2, draft('Dentist'), T0);
    const ahead = await getTaskDay(db.read, D2, D0);
    expect(ahead.tasks.map((t) => [t.task.title, t.preview])).toEqual([
      ['Dentist', false],
      ['Study', true],
    ]);
    expect(await db.read.get('SELECT COUNT(*) AS n FROM day_tasks')).toEqual({ n: 2 });
    // Today's own read has no previews.
    expect((await getTaskDay(db.read, D0, D0)).tasks.every((t) => !t.preview)).toBe(true);
  });
});

describe('v11 → v12 migration', () => {
  it('adds run and repeat end days, and every task stays a one-day task', async () => {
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
    ])
      conn.raw.exec(step);
    conn.raw
      .exec(`INSERT INTO day_tasks (id, local_date, title, target, unit, sort_order, created_at, updated_at)
      VALUES ('t1', '2026-11-03', 'Laundry', 1, '', 0, 1, 1);
      INSERT INTO task_routines (id, title, target, unit, checkoff, sort_order, last_planned_date, created_at, updated_at)
      VALUES ('r1', 'Study', 1, '', 0, 0, '2026-11-03', 1, 1);
      PRAGMA user_version = 11;`);
    expect(await migrateDatabase(conn, logger)).toMatchObject({ from: 11, to: SCHEMA_VERSION });
    expect(conn.raw.prepare('SELECT title, end_date FROM day_tasks').get()).toEqual({
      title: 'Laundry',
      end_date: null,
    });
    expect(conn.raw.prepare('SELECT end_date FROM task_routines').get()).toEqual({
      end_date: null,
    });
    expect(conn.raw.pragma('user_version', { simple: true })).toBe(SCHEMA_VERSION);
    await conn.close();
  });
});
