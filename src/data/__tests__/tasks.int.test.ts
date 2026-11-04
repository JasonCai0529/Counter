import Database from 'better-sqlite3';

import { logger } from '../../platform/logging/logger';
import { validateStagedDatabase } from '../backup/restoreChecks';
import { SCHEMA_V4, SCHEMA_V5_STEP, SCHEMA_VERSION } from '../database/schema';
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
  deleteTaskEntry,
  recordTaskProgress,
  reorderTasks,
  updateTask,
} from '../repositories/taskRepository';
import { ms } from './fixtures';
import { nodeConnection, openTestDb, tempDbFile, type TestDb } from './nodeSqlite';

const T0 = ms(2026, 11, 4, 9);
const TODAY = '2026-11-04';
const YESTERDAY = '2026-11-03';
const DAY = 86_400_000;
let db: TestDb;

beforeEach(async () => {
  db = await openTestDb();
});
afterEach(async () => {
  await db.dispose();
});

const standalone = (title: string, target: number, unit = '', date = TODAY, now = T0) =>
  createTask(db, date, { title, target, unit, counterId: null }, now);

describe('day task list', () => {
  it('plans a day in order and tracks standalone progress up to done', async () => {
    const balls = await standalone('Pot balls', 50, 'balls');
    const qs = await standalone('Questions', 30);
    let day = await getTaskDay(db.read, TODAY);
    expect(day.tasks.map((t) => t.task.title)).toEqual(['Pot balls', 'Questions']);
    expect(day.summary).toMatchObject({ total: 2, done: 0, fraction: 0, allDone: false });

    const a = await recordTaskProgress(db, { taskId: balls.id, value: 20 }, T0 + 1);
    expect(a).toMatchObject({ before: 0, after: 20, completed: false });
    const b = await recordTaskProgress(db, { taskId: balls.id, value: 30 }, T0 + 2);
    expect(b).toMatchObject({ before: 20, after: 50, completed: true });
    // Going past the number is fine and never "completes" twice.
    const c = await recordTaskProgress(db, { taskId: balls.id, value: 5 }, T0 + 3);
    expect(c.completed).toBe(false);

    await recordTaskProgress(db, { taskId: qs.id, value: 15 }, T0 + 4);
    day = await getTaskDay(db.read, TODAY);
    expect(day.tasks[0]).toMatchObject({ progress: 55, done: true, fraction: 1 });
    expect(day.tasks[0]!.entries.map((e) => e.value)).toEqual([5, 30, 20]);
    expect(day.tasks[1]).toMatchObject({ progress: 15, done: false, fraction: 0.5 });
    // Overshoot on one task can't hide the gap on another.
    expect(day.summary).toMatchObject({ total: 2, done: 1, fraction: 0.75, allDone: false });
  });

  it('undo deletes the entry; a second undo is harmless', async () => {
    const t = await standalone('Questions', 30);
    const r = await recordTaskProgress(db, { taskId: t.id, value: 30 }, T0);
    expect(await deleteTaskEntry(db, r.entryId)).toMatchObject({ taskId: t.id, value: 30 });
    expect(await deleteTaskEntry(db, r.entryId)).toBeNull();
    expect((await getTaskDay(db.read, TODAY)).tasks[0]).toMatchObject({ progress: 0, done: false });
  });

  it('a linked task follows its Counter for that day only, by the Counter’s own measure', async () => {
    const pushups = await createCounter(
      db,
      { title: 'Push-ups', mode: 'tap', target: 100, unit: 'reps', period: 'weekly' },
      T0 - 3 * DAY,
    );
    // Yesterday's taps belong to the week, not to today's task.
    await recordProgress(db, { counterId: pushups.id, value: 1, loggedAt: T0 - DAY }, T0 - DAY);
    const task = await createTask(
      db,
      TODAY,
      { title: 'Push-ups', target: 3, unit: 'ignored', counterId: pushups.id },
      T0,
    );
    for (let i = 0; i < 3; i++)
      await recordProgress(db, { counterId: pushups.id, value: 1 }, T0 + i);
    const day = await getTaskDay(db.read, TODAY);
    expect(day.tasks[0]).toMatchObject({ progress: 3, done: true });
    // The Counter's unit is shown, not a copy that could drift.
    expect(day.tasks[0]!.task.unit).toBe('reps');
    expect(day.tasks[0]!.counter).toMatchObject({ id: pushups.id, title: 'Push-ups', mode: 'tap' });
    // Progress goes on the Counter, never on the task.
    await expect(recordTaskProgress(db, { taskId: task.id, value: 1 }, T0)).rejects.toMatchObject({
      code: 'task_linked',
    });

    const plank = await createCounter(
      db,
      { title: 'Plank', mode: 'amount', goal: 'single', target: 60, unit: 's', period: 'daily' },
      T0,
    );
    await createTask(db, TODAY, { title: 'Plank', target: 60, unit: '', counterId: plank.id }, T0);
    await recordProgress(db, { counterId: plank.id, value: 40 }, T0 + 10);
    await recordProgress(db, { counterId: plank.id, value: 30 }, T0 + 11);
    // In one go: the best attempt, not 70.
    expect((await getTaskDay(db.read, TODAY)).tasks[1]).toMatchObject({
      progress: 40,
      done: false,
    });
  });

  it('only links to active Counters, and never relinks a task that has its own progress', async () => {
    const c = await createCounter(
      db,
      { title: 'Reading', mode: 'tap', target: null, unit: '', period: 'daily' },
      T0,
    );
    await setCounterStatus(db, c.id, 'archived', T0);
    await expect(
      createTask(db, TODAY, { title: 'Read', target: 1, unit: '', counterId: c.id }, T0),
    ).rejects.toMatchObject({ code: 'counter_inactive' });
    await setCounterStatus(db, c.id, 'active', T0);

    const t = await standalone('Read', 2);
    await recordTaskProgress(db, { taskId: t.id, value: 1 }, T0);
    await expect(
      updateTask(db, t.id, { title: 'Read', target: 2, unit: '', counterId: c.id }, T0),
    ).rejects.toMatchObject({ code: 'task_has_progress' });
    // Renaming and changing the number keep the progress.
    await updateTask(
      db,
      t.id,
      { title: 'Read pages', target: 1, unit: 'pages', counterId: null },
      T0,
    );
    expect((await getTaskDay(db.read, TODAY)).tasks[0]).toMatchObject({
      task: { title: 'Read pages', unit: 'pages' },
      progress: 1,
      done: true,
    });
  });

  it('deleting a Counter keeps the task, unlinked; deleting a task leaves the Counter alone', async () => {
    const c = await createCounter(
      db,
      { title: 'Gym', mode: 'tap', target: null, unit: '', period: 'daily' },
      T0,
    );
    const t = await createTask(
      db,
      TODAY,
      { title: 'Gym', target: 1, unit: '', counterId: c.id },
      T0,
    );
    await recordProgress(db, { counterId: c.id, value: 1 }, T0);
    await deleteTask(db, t.id, T0);
    expect((await db.read.get<{ n: number }>('SELECT COUNT(*) AS n FROM entries'))?.n).toBe(1);

    const t2 = await createTask(
      db,
      TODAY,
      { title: 'Gym', target: 1, unit: '', counterId: c.id },
      T0,
    );
    await deleteCounter(db, c.id);
    const day = await getTaskDay(db.read, TODAY);
    expect(day.tasks[0]).toMatchObject({
      task: { id: t2.id, counterId: null },
      counter: null,
      progress: 0,
    });
  });

  it('earlier lists are a record: no edits, no progress, no deletes', async () => {
    const t = await standalone('Questions', 30, '', YESTERDAY, T0 - DAY);
    await recordTaskProgress(db, { taskId: t.id, value: 10 }, T0 - DAY);
    await expect(standalone('Late', 1, '', YESTERDAY)).rejects.toMatchObject({ code: 'task_past' });
    await expect(recordTaskProgress(db, { taskId: t.id, value: 1 }, T0)).rejects.toMatchObject({
      code: 'task_past',
    });
    await expect(
      updateTask(db, t.id, { title: 'X', target: 1, unit: '', counterId: null }, T0),
    ).rejects.toMatchObject({ code: 'task_past' });
    await expect(deleteTask(db, t.id, T0)).rejects.toMatchObject({ code: 'task_past' });
  });

  it('repeats an earlier list with fresh progress, dropping links to inactive Counters', async () => {
    const active = await createCounter(
      db,
      { title: 'Push-ups', mode: 'tap', target: null, unit: 'reps', period: 'daily' },
      T0 - 2 * DAY,
    );
    const gone = await createCounter(
      db,
      { title: 'Old', mode: 'tap', target: null, unit: '', period: 'daily' },
      T0 - 2 * DAY,
    );
    const now = T0 - DAY;
    await createTask(
      db,
      YESTERDAY,
      { title: 'Push-ups', target: 20, unit: '', counterId: active.id },
      now,
    );
    await createTask(db, YESTERDAY, { title: 'Old', target: 5, unit: '', counterId: gone.id }, now);
    const balls = await standalone('Pot balls', 50, 'balls', YESTERDAY, now);
    await recordTaskProgress(db, { taskId: balls.id, value: 50 }, now);
    await setCounterStatus(db, gone.id, 'completed', T0);

    const day0 = await getTaskDay(db.read, TODAY);
    expect(day0.previous).toEqual({ date: YESTERDAY, count: 3 });
    expect(await copyTaskList(db, YESTERDAY, TODAY, T0)).toEqual({ copied: 3 });

    const day = await getTaskDay(db.read, TODAY);
    expect(
      day.tasks.map((t) => [t.task.title, t.task.target, t.task.counterId, t.progress]),
    ).toEqual([
      ['Push-ups', 20, active.id, 0],
      ['Old', 5, null, 0],
      ['Pot balls', 50, null, 0],
    ]);
    // Yesterday's record is unchanged.
    const history = await getTaskHistory(db.read, TODAY);
    expect(history).toEqual([
      {
        date: YESTERDAY,
        titles: ['Push-ups', 'Old', 'Pot balls'],
        summary: { total: 3, done: 1, fraction: 1 / 3, allDone: false },
      },
    ]);
  });

  it('reorders, validates and caps a day', async () => {
    const a = await standalone('A', 1);
    const b = await standalone('B', 1);
    await reorderTasks(db, TODAY, [b.id, a.id], T0);
    expect((await getTaskDay(db.read, TODAY)).tasks.map((t) => t.task.title)).toEqual(['B', 'A']);
    await expect(standalone('  ', 1)).rejects.toMatchObject({ code: 'validation' });
    await expect(
      createTask(db, TODAY, { title: 'X', target: null, unit: '', counterId: null }, T0),
    ).rejects.toMatchObject({ code: 'validation' });
    await expect(standalone('X', 0)).rejects.toMatchObject({ code: 'validation' });
    for (let i = 0; i < 18; i++) await standalone(`T${i}`, 1);
    await expect(standalone('One too many', 1)).rejects.toMatchObject({ code: 'task_limit' });
  });

  it('Delete All Data removes every list', async () => {
    const t = await standalone('A', 1);
    await recordTaskProgress(db, { taskId: t.id, value: 1 }, T0);
    await deleteAllCounterData(db);
    const n = await db.read.get<{ a: number; b: number }>(
      'SELECT (SELECT COUNT(*) FROM day_tasks) AS a, (SELECT COUNT(*) FROM day_task_entries) AS b',
    );
    expect(n).toEqual({ a: 0, b: 0 });
  });

  it('restore validation accepts task lists and rejects broken ones', async () => {
    const t = await standalone('A', 1);
    await recordTaskProgress(db, { taskId: t.id, value: 1 }, T0);
    expect((await validateStagedDatabase(db.read)).ok).toBe(true);
    await db.read.exec('PRAGMA foreign_keys = OFF');
    await db.read.run(
      "INSERT INTO day_task_entries (id, task_id, value, logged_at, created_at) VALUES ('x', 'nope', 1, 1, 1)",
    );
    expect(await validateStagedDatabase(db.read)).toMatchObject({ ok: false });
  });
});

describe('v5 → v6 migration', () => {
  it('adds the task tables and leaves Counters and entries untouched', async () => {
    const loc = tempDbFile();
    const raw = new Database(loc.file);
    raw.exec(SCHEMA_V4);
    raw.exec(SCHEMA_V5_STEP);
    raw.exec(`
      INSERT INTO counters (id, title, mode, target, unit, period, anchor_date, status, sort_order, created_at, updated_at)
      VALUES ('c1', 'Gym', 'tap', 3, '', 'daily', '2026-10-01', 'active', 0, 1, 1);
      INSERT INTO entries VALUES ('e1', 'c1', 2, NULL, 1, '2026-10-01', 0, 1);
      PRAGMA user_version = 5;
    `);
    raw.close();
    const conn = nodeConnection(loc.file);
    expect(await migrateDatabase(conn, logger)).toMatchObject({ from: 5, to: SCHEMA_VERSION });
    expect(await conn.get('SELECT COUNT(*) AS n FROM day_tasks')).toEqual({ n: 0 });
    expect(await conn.get('SELECT COUNT(*) AS n, SUM(value) AS t FROM entries')).toEqual({
      n: 1,
      t: 2,
    });
    await conn.close();
  });
});
