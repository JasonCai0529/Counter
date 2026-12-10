import { logger } from '../../platform/logging/logger';
import { validateStagedDatabase } from '../backup/restoreChecks';
import {
  SCHEMA_V4,
  SCHEMA_V5_STEP,
  SCHEMA_V6_STEP,
  SCHEMA_V7_STEP,
  SCHEMA_V8_STEP,
  SCHEMA_V10_STEP,
  SCHEMA_VERSION,
} from '../database/schema';
import { migrateDatabase } from '../migrations/migrate';
import { getTaskDay, getTaskHistory } from '../queries/taskQueries';
import {
  createCounter,
  deleteAllCounterData,
  deleteCounter,
  setCounterStatus,
} from '../repositories/counterRepository';
import { recordProgress } from '../repositories/progressRepository';
import {
  copyTaskList,
  createTask,
  deleteTask,
  planRoutines,
  recordTaskProgress,
  reorderTasks,
  routinesDue,
  updateTask,
} from '../repositories/taskRepository';
import { ms } from './fixtures';
import { nodeConnection, openTestDb, tempDbFile, type TestDb } from './nodeSqlite';

// Tasks that repeat every day (D-046) and repeating only part of a list.
const DAY = 86_400_000;
const T0 = ms(2026, 11, 4, 9);
const D0 = '2026-11-04';
const D1 = '2026-11-05';
const D2 = '2026-11-06';
const D4 = '2026-11-08';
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
const daily = (title: string, target = 1, unit = '', date = D0, now = T0) =>
  createTask(db, date, draft(title, target, unit), now, { repeatDaily: true });
const titles = async (date: string) =>
  (await getTaskDay(db.read, date)).tasks.map((t) => t.task.title);
/** What the app does on opening a day's list. */
const open = async (date: string, now: number) => {
  if (await routinesDue(db.read, date)) await planRoutines(db, date, now);
  return getTaskDay(db.read, date);
};

describe('tasks that repeat every day', () => {
  it('places each one on a new day once, with fresh progress, ahead of one-offs added later', async () => {
    const study = await daily('Study', 60, 'min');
    await createTask(db, D0, draft('Call mum'), T0);
    await daily('Workout', 1);
    await recordTaskProgress(db, { taskId: study.id, value: 60 }, T0 + 1);
    expect(study.routineId).not.toBeNull();
    // Today's own copy exists already: nothing to place.
    expect(await routinesDue(db.read, D0)).toBe(false);

    const day1 = await open(D1, T0 + DAY);
    expect(day1.tasks.map((t) => [t.task.title, t.progress, t.task.routineId != null])).toEqual([
      ['Study', 0, true],
      ['Workout', 0, true],
    ]);
    // Opening again places nothing twice.
    expect(await planRoutines(db, D1, T0 + DAY + 1)).toEqual({ placed: 0 });
    expect(await titles(D1)).toEqual(['Study', 'Workout']);
    // Yesterday kept its own progress and its one-off.
    expect((await getTaskDay(db.read, D0)).tasks.map((t) => [t.task.title, t.progress])).toEqual([
      ['Study', 60],
      ['Call mum', 0],
      ['Workout', 0],
    ]);
  });

  it('never fills in a day nobody opened, and never touches an earlier day', async () => {
    await daily('Study');
    await open(D4, T0 + 4 * DAY);
    expect(await titles(D4)).toEqual(['Study']);
    expect(await titles(D1)).toEqual([]);
    expect(await titles(D2)).toEqual([]);
    // Asked for a day that's already past, it does nothing.
    expect(await planRoutines(db, D2, T0 + 4 * DAY)).toEqual({ placed: 0 });
    expect(await getTaskHistory(db.read, D4)).toHaveLength(1);
  });

  it('removed from today stays off today, and comes back tomorrow', async () => {
    const t = await daily('Study');
    await deleteTask(db, t.id, T0);
    expect((await open(D0, T0 + 5)).tasks).toEqual([]);
    expect(await titles(D0)).toEqual([]);
    expect((await open(D1, T0 + DAY)).tasks.map((x) => x.task.title)).toEqual(['Study']);
  });

  it('stop repeating: today goes, later days stay empty', async () => {
    const t = await daily('Study');
    await deleteTask(db, t.id, T0, { stopRepeating: true });
    expect((await open(D1, T0 + DAY)).tasks).toEqual([]);
    expect(await db.read.get('SELECT COUNT(*) AS n FROM task_routines')).toEqual({ n: 0 });
  });

  it('edits apply from today on; turning the switch off keeps today as a one-off', async () => {
    const t = await daily('Study', 60, 'min');
    await updateTask(db, t.id, draft('Study', 90, 'min'), T0 + 1);
    const day1 = await open(D1, T0 + DAY);
    expect(day1.tasks[0]!.task).toMatchObject({ title: 'Study', target: 90 });
    // Yesterday's copy took the edit that day; the record is what it was then.
    expect((await getTaskDay(db.read, D0)).tasks[0]!.task.target).toBe(90);

    const today = day1.tasks[0]!.task;
    await updateTask(db, today.id, draft('Study', 90, 'min'), T0 + DAY + 1, {
      repeatDaily: false,
    });
    expect((await getTaskDay(db.read, D1)).tasks[0]!.task.routineId).toBeNull();
    expect((await open(D2, T0 + 2 * DAY)).tasks).toEqual([]);
  });

  it('switching on for a task already on the list makes it repeat from tomorrow', async () => {
    const t = await createTask(db, D0, draft('Workout'), T0);
    const after = await updateTask(db, t.id, draft('Workout'), T0 + 1, { repeatDaily: true });
    expect(after.routineId).not.toBeNull();
    expect(await routinesDue(db.read, D0)).toBe(false);
    expect((await open(D1, T0 + DAY)).tasks.map((x) => x.task.title)).toEqual(['Workout']);
  });

  it('keeps the order you last arranged', async () => {
    const a = await daily('A');
    const b = await daily('B');
    const c = await createTask(db, D0, draft('one-off'), T0);
    await reorderTasks(db, D0, [c.id, b.id, a.id], T0 + 1);
    expect((await open(D1, T0 + DAY)).tasks.map((x) => x.task.title)).toEqual(['B', 'A']);
  });

  it('follows its Counter; a Counter that is not active or deleted leaves it on its own', async () => {
    const study = await createCounter(
      db,
      { title: 'Study', mode: 'amount', target: null, unit: 'min', period: 'daily' },
      T0 - DAY,
    );
    const gym = await createCounter(
      db,
      { title: 'Gym', mode: 'tap', target: null, unit: '', period: 'daily' },
      T0 - DAY,
    );
    await createTask(db, D0, draft('Study', 60, 'min', study.id), T0, { repeatDaily: true });
    await createTask(db, D0, draft('Gym', 1, '', gym.id), T0, { repeatDaily: true });
    await setCounterStatus(db, gym.id, 'archived', T0 + 1);

    const day1 = await open(D1, T0 + DAY);
    await recordProgress(db, { counterId: study.id, value: 45 }, T0 + DAY + 1);
    const read = await getTaskDay(db.read, D1);
    expect(read.tasks.map((t) => [t.task.title, t.task.counterId, t.progress])).toEqual([
      ['Study', study.id, 45],
      ['Gym', null, 0],
    ]);
    expect(day1.tasks).toHaveLength(2);

    await deleteCounter(db, study.id);
    const day2 = await open(D2, T0 + 2 * DAY);
    expect(day2.tasks.map((t) => [t.task.title, t.task.counterId])).toEqual([
      ['Study', null],
      ['Gym', null],
    ]);
  });

  it('respects the day cap and the cap on routines', async () => {
    for (let i = 0; i < 20; i++) await createTask(db, D1, draft(`x${i}`), T0);
    await daily('Study');
    expect(await planRoutines(db, D1, T0 + 1)).toEqual({ placed: 0 });
    expect(await routinesDue(db.read, D1)).toBe(false);
    for (let i = 1; i < 20; i++) await daily(`r${i}`, 1, '', D2, T0 + i);
    await expect(daily('one too many', 1, '', D2)).rejects.toMatchObject({ code: 'task_limit' });
  });

  it('Delete All Data and restore checks cover routines', async () => {
    await daily('Study');
    expect((await validateStagedDatabase(db.read)).ok).toBe(true);
    await db.read.run("UPDATE task_routines SET last_planned_date = 'soon'");
    expect(await validateStagedDatabase(db.read)).toMatchObject({ ok: false });
    await deleteAllCounterData(db);
    expect(
      await db.read.get(
        'SELECT (SELECT COUNT(*) FROM task_routines) AS r, (SELECT COUNT(*) FROM day_tasks) AS t',
      ),
    ).toEqual({ r: 0, t: 0 });
  });
});

describe('repeating an earlier list', () => {
  it('offers and copies only one-offs; with a selection, only the picked ones, in order', async () => {
    const now = T0 - DAY;
    await daily('Study', 1, '', '2026-11-03', now);
    const a = await createTask(db, '2026-11-03', draft('Laundry'), now);
    await createTask(db, '2026-11-03', draft('Groceries'), now);
    const c = await createTask(db, '2026-11-03', draft('Call mum'), now);

    const today = await open(D0, T0);
    expect(today.tasks.map((t) => t.task.title)).toEqual(['Study']);
    expect(today.previous).toEqual({ date: '2026-11-03', count: 3 });

    expect(await copyTaskList(db, '2026-11-03', D0, T0, [c.id, a.id])).toEqual({ copied: 2 });
    expect(await titles(D0)).toEqual(['Study', 'Laundry', 'Call mum']);
    // Everything else, with no selection: routines are never copied twice.
    expect(await copyTaskList(db, '2026-11-03', D0, T0)).toEqual({ copied: 3 });
    expect((await titles(D0)).filter((t) => t === 'Study')).toHaveLength(1);
  });

  it('a day with only routines is not offered to repeat', async () => {
    await daily('Study', 1, '', '2026-11-03', T0 - DAY);
    expect((await open(D0, T0)).previous).toBeNull();
  });
});

describe('v10 → v11 migration', () => {
  it('adds routines and leaves every list as it was', async () => {
    const { file } = tempDbFile();
    const conn = nodeConnection(file);
    for (const step of [
      SCHEMA_V4,
      SCHEMA_V5_STEP,
      SCHEMA_V6_STEP,
      SCHEMA_V7_STEP,
      SCHEMA_V8_STEP,
      SCHEMA_V10_STEP,
    ])
      conn.raw.exec(step);
    conn.raw
      .exec(`INSERT INTO day_tasks (id, local_date, title, target, unit, sort_order, created_at, updated_at)
      VALUES ('t1', '2026-11-03', 'Laundry', 1, '', 0, 1, 1);
      PRAGMA user_version = 10;`);
    expect(await migrateDatabase(conn, logger)).toMatchObject({ from: 10, to: SCHEMA_VERSION });
    expect(conn.raw.prepare('SELECT title, routine_id FROM day_tasks').get()).toEqual({
      title: 'Laundry',
      routine_id: null,
    });
    expect(conn.raw.prepare('SELECT COUNT(*) AS n FROM task_routines').get()).toEqual({ n: 0 });
    await conn.close();
  });
});
