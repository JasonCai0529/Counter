import { type CalendarDate, localDateOf } from '../../domain/period/calendarDate';
import { newId } from '../../domain/progress/ids';
import { validateValue } from '../../domain/progress/rules';
import {
  isOnDay,
  lastDayOf,
  TASKS_PER_DAY_MAX,
  validateSchedule,
  validateTaskDraft,
} from '../../domain/tasks/rules';
import type { DayTask } from '../../domain/tasks/types';
import { AppError } from '../../shared/errors/AppError';
import type { SqlExecutor } from '../database/types';
import { type AppDatabase, writeTransaction } from '../database/writeQueue';
import { TASK_COLUMNS, type TaskRow, toTask } from '../mappers';

export type TaskDraftInput = {
  title: string;
  target: number | null;
  unit: string;
  counterId: string | null;
  /** Done or not (D-041): target 1, no unit. */
  checkoff?: boolean;
};

async function loadTask(tx: SqlExecutor, id: string): Promise<DayTask> {
  const row = await tx.get<TaskRow>(`SELECT ${TASK_COLUMNS} FROM day_tasks WHERE id = ?`, [id]);
  if (!row) throw new AppError('task_not_found', { detail: id });
  return toTask(row);
}

/**
 * Earlier days are a record of what happened: only a task still on today's
 * list, or a later one, changes. A several-day task stays editable until its
 * last day has passed (D-051).
 */
function assertEditable(lastDay: CalendarDate, now: number) {
  if (lastDay < localDateOf(now)) throw new AppError('task_past');
}

/** Tasks on `date`'s list: one-day tasks of that date and runs that cover it. */
const ON_DAY = 'local_date <= ? AND COALESCE(end_date, local_date) >= ?';

function schedule(
  start: CalendarDate,
  end: CalendarDate | null,
  now: number,
  started = false,
): { start: CalendarDate; end: CalendarDate | null } {
  const v = validateSchedule({ start, end }, localDateOf(now), started);
  if (!v.ok) throw new AppError('validation', { userMessage: v.error });
  return v.value;
}

function validate(draft: TaskDraftInput) {
  const v = validateTaskDraft(draft);
  if (!v.ok) throw new AppError('validation', { userMessage: v.error });
  return v.value;
}

/** A link only makes sense to a Counter that can still take progress. */
async function assertLinkable(tx: SqlExecutor, counterId: string | null) {
  if (counterId == null) return;
  const c = await tx.get<{ status: string }>('SELECT status FROM counters WHERE id = ?', [
    counterId,
  ]);
  if (!c) throw new AppError('counter_not_found');
  if (c.status !== 'active') throw new AppError('counter_inactive');
}

async function countOn(tx: SqlExecutor, date: CalendarDate): Promise<number> {
  const r = await tx.get<{ n: number }>(`SELECT COUNT(*) AS n FROM day_tasks WHERE ${ON_DAY}`, [
    date,
    date,
  ]);
  return r?.n ?? 0;
}

async function nextSortOrder(tx: SqlExecutor, date: CalendarDate): Promise<number> {
  const r = await tx.get<{ m: number | null }>(
    `SELECT MAX(sort_order) AS m FROM day_tasks WHERE ${ON_DAY}`,
    [date, date],
  );
  return (r?.m ?? -1) + 1;
}

type ValidDraft = ReturnType<typeof validate>;

/**
 * A routine is the standing plan for a task that repeats every day (D-046).
 * It is "planned" for `date` already: the day's copy exists, so it isn't
 * placed again until the next day.
 */
async function insertRoutine(
  tx: SqlExecutor,
  d: ValidDraft,
  date: CalendarDate,
  now: number,
  until: CalendarDate | null = null,
): Promise<string> {
  const n = await tx.get<{ n: number; m: number | null }>(
    'SELECT COUNT(*) AS n, MAX(sort_order) AS m FROM task_routines',
  );
  if ((n?.n ?? 0) >= TASKS_PER_DAY_MAX) throw new AppError('task_limit');
  const id = newId();
  await tx.run(
    `INSERT INTO task_routines (id, title, target, unit, counter_id, checkoff, sort_order, last_planned_date, end_date, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      d.title,
      d.target,
      d.unit,
      d.counterId,
      d.checkoff ? 1 : 0,
      (n?.m ?? -1) + 1,
      date,
      until,
      now,
      now,
    ],
  );
  return id;
}

export type TaskScheduleOptions = {
  /** Put it on the list every day from its start (D-046). One-day tasks only. */
  repeatDaily?: boolean;
  /** Repeating: the last day it is placed (D-051). Null or absent: no end. */
  repeatUntil?: CalendarDate | null;
  /** Several days (D-051): the run's last day. Null or absent: one day. */
  endDate?: CalendarDate | null;
};

function validRepeatUntil(start: CalendarDate, until: CalendarDate | null | undefined) {
  if (until == null) return null;
  if (until < start) {
    throw new AppError('validation', { userMessage: 'Stop repeating on or after its first day.' });
  }
  return until;
}

/**
 * New tasks go to the end of the list of the day they start, in the order
 * they were planned. A day can be planned ahead; earlier days can't (D-051).
 */
export function createTask(
  db: AppDatabase,
  date: CalendarDate,
  input: TaskDraftInput,
  now = Date.now(),
  options: TaskScheduleOptions = {},
): Promise<DayTask> {
  return writeTransaction(db, async (tx) => {
    assertEditable(date, now);
    const when = schedule(date, options.endDate ?? null, now);
    if (when.end != null && options.repeatDaily) {
      throw new AppError('validation', {
        userMessage: 'A task that takes several days doesn’t repeat.',
      });
    }
    const d = validate(input);
    await assertLinkable(tx, d.counterId);
    if ((await countOn(tx, when.start)) >= TASKS_PER_DAY_MAX) throw new AppError('task_limit');
    const routineId = options.repeatDaily
      ? await insertRoutine(
          tx,
          d,
          when.start,
          now,
          validRepeatUntil(when.start, options.repeatUntil),
        )
      : null;
    const id = newId();
    await tx.run(
      `INSERT INTO day_tasks (id, local_date, title, target, unit, counter_id, checkoff, sort_order, routine_id, end_date, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        when.start,
        d.title,
        d.target,
        d.unit,
        d.counterId,
        d.checkoff ? 1 : 0,
        await nextSortOrder(tx, when.start),
        routineId,
        when.end,
        now,
        now,
      ],
    );
    return loadTask(tx, id);
  });
}

/**
 * A standalone task that already has its own progress can't start following
 * a Counter: its entries would silently stop counting.
 */
export function updateTask(
  db: AppDatabase,
  id: string,
  input: TaskDraftInput,
  now = Date.now(),
  options: TaskScheduleOptions & { startDate?: CalendarDate } = {},
): Promise<DayTask> {
  return writeTransaction(db, async (tx) => {
    const current = await loadTask(tx, id);
    assertEditable(lastDayOf(current), now);
    const today = localDateOf(now);
    // A task that has started keeps its first day; only its finish can move.
    const started = current.localDate <= today;
    const when = schedule(
      started ? current.localDate : (options.startDate ?? current.localDate),
      options.endDate === undefined ? current.endDate : options.endDate,
      now,
      started && current.localDate < today,
    );
    const repeat = options.repeatDaily ?? current.routineId != null;
    if (when.end != null && repeat) {
      throw new AppError('validation', {
        userMessage: 'A task that takes several days doesn’t repeat.',
      });
    }
    const d = validate(input);
    if (d.counterId !== current.counterId) {
      await assertLinkable(tx, d.counterId);
      if (current.counterId == null && d.counterId != null) {
        const n = await tx.get<{ n: number }>(
          'SELECT COUNT(*) AS n FROM day_task_entries WHERE task_id = ?',
          [id],
        );
        if ((n?.n ?? 0) > 0) throw new AppError('task_has_progress');
      }
    }
    if (when.start !== current.localDate) {
      if ((await countOn(tx, when.start)) >= TASKS_PER_DAY_MAX) throw new AppError('task_limit');
    }
    await tx.run(
      `UPDATE day_tasks SET title = ?, target = ?, unit = ?, counter_id = ?, checkoff = ?,
         local_date = ?, end_date = ?, updated_at = ? WHERE id = ?`,
      [d.title, d.target, d.unit, d.counterId, d.checkoff ? 1 : 0, when.start, when.end, now, id],
    );
    // Every day (D-046): a change applies from today on; earlier days keep theirs.
    const until =
      options.repeatUntil === undefined
        ? current.routineId != null
          ? ((
              await tx.get<{ end_date: string | null }>(
                'SELECT end_date FROM task_routines WHERE id = ?',
                [current.routineId],
              )
            )?.end_date ?? null)
          : null
        : validRepeatUntil(when.start, options.repeatUntil);
    if (repeat && current.routineId == null) {
      const routineId = await insertRoutine(tx, d, when.start, now, until);
      await tx.run('UPDATE day_tasks SET routine_id = ? WHERE id = ?', [routineId, id]);
    } else if (repeat && current.routineId != null) {
      await tx.run(
        `UPDATE task_routines SET title = ?, target = ?, unit = ?, counter_id = ?, checkoff = ?,
           end_date = ?, last_planned_date = MAX(last_planned_date, ?), updated_at = ? WHERE id = ?`,
        [
          d.title,
          d.target,
          d.unit,
          d.counterId,
          d.checkoff ? 1 : 0,
          until,
          when.start,
          now,
          current.routineId,
        ],
      );
    } else if (!repeat && current.routineId != null) {
      // Stops future days. Today's copy stays, with its progress, as a one-off.
      await tx.run('DELETE FROM task_routines WHERE id = ?', [current.routineId]);
    }
    return loadTask(tx, id);
  });
}

/**
 * Removes the task from its day, with its own entries. A linked Counter's
 * entries are untouched. A task that repeats every day comes back tomorrow
 * unless `stopRepeating` also ends its routine (D-046).
 */
export function deleteTask(
  db: AppDatabase,
  id: string,
  now = Date.now(),
  options: { stopRepeating?: boolean } = {},
) {
  return writeTransaction(db, async (tx) => {
    const current = await loadTask(tx, id);
    assertEditable(lastDayOf(current), now);
    await tx.run('DELETE FROM day_tasks WHERE id = ?', [id]);
    if (options.stopRepeating && current.routineId != null) {
      await tx.run('DELETE FROM task_routines WHERE id = ?', [current.routineId]);
    }
    return { deleted: true, localDate: current.localDate };
  });
}

export function reorderTasks(
  db: AppDatabase,
  date: CalendarDate,
  orderedIds: readonly string[],
  now = Date.now(),
) {
  return writeTransaction(db, async (tx) => {
    assertEditable(date, now);
    let i = 0;
    for (const id of orderedIds) {
      await tx.run(
        `UPDATE day_tasks SET sort_order = ?, updated_at = ? WHERE id = ? AND ${ON_DAY}`,
        [i, now, id, date, date],
      );
      // Tomorrow's list starts in the order you last arranged (D-046).
      await tx.run(
        `UPDATE task_routines SET sort_order = ?, updated_at = ?
         WHERE id = (SELECT routine_id FROM day_tasks WHERE id = ? AND local_date = ?)`,
        [i, now, id, date],
      );
      i += 1;
    }
  });
}

export type TaskRecordOutcome = {
  entryId: string;
  taskId: string;
  value: number;
  before: number;
  after: number;
  /** This add took the task from short of its number to done. */
  completed: boolean;
};

/**
 * Progress on a standalone task. Only today's list takes progress; a linked
 * task's progress is recorded on its Counter, where CEREMONY lives.
 */
export function recordTaskProgress(
  db: AppDatabase,
  input: { taskId: string; value: number },
  now = Date.now(),
): Promise<TaskRecordOutcome> {
  return writeTransaction(db, async (tx) => {
    const task = await loadTask(tx, input.taskId);
    if (task.counterId != null) throw new AppError('task_linked');
    // Only the day it's on: not before it starts, not after its run ends (D-051).
    if (!isOnDay(task, localDateOf(now))) {
      throw new AppError(task.localDate > localDateOf(now) ? 'task_future' : 'task_past');
    }
    const value = validateValue(task.checkoff ? 1 : input.value);
    if (!value.ok) throw new AppError('validation', { userMessage: value.error });
    const sum = await tx.get<{ t: number | null }>(
      'SELECT SUM(value) AS t FROM day_task_entries WHERE task_id = ?',
      [task.id],
    );
    const before = sum?.t ?? 0;
    // A check task is done once; a second tap would read "2 of 1".
    if (task.checkoff && before > 0) {
      throw new AppError('validation', { userMessage: 'That task is already done.' });
    }
    const entryId = newId();
    await tx.run(
      'INSERT INTO day_task_entries (id, task_id, value, logged_at, created_at) VALUES (?, ?, ?, ?, ?)',
      [entryId, task.id, value.value, now, now],
    );
    const after = before + value.value;
    return {
      entryId,
      taskId: task.id,
      value: value.value,
      before,
      after,
      completed: before < task.target && after >= task.target,
    };
  });
}

/** Undo and correction delete the real row; a second delete resolves to null. */
export function deleteTaskEntry(db: AppDatabase, entryId: string) {
  return writeTransaction(db, async (tx) => {
    const row = await tx.get<{ task_id: string; value: number }>(
      'SELECT task_id, value FROM day_task_entries WHERE id = ?',
      [entryId],
    );
    if (!row) return null;
    await tx.run('DELETE FROM day_task_entries WHERE id = ?', [entryId]);
    return { entryId, taskId: row.task_id, value: row.value };
  });
}

/**
 * Plans `toDate` from an earlier list: same names, numbers and links, fresh
 * progress. A link to a Counter that is no longer active is dropped. Tasks
 * that repeat every day are skipped: they place themselves (D-046). With
 * `taskIds`, only those tasks are copied.
 */
export function copyTaskList(
  db: AppDatabase,
  fromDate: CalendarDate,
  toDate: CalendarDate,
  now = Date.now(),
  taskIds?: readonly string[],
): Promise<{ copied: number }> {
  return writeTransaction(db, async (tx) => {
    assertEditable(toDate, now);
    const all = await tx.all<TaskRow & { c_status: string | null }>(
      `SELECT ${TASK_COLUMNS.split(', ')
        .map((c) => `t.${c}`)
        .join(', ')}, c.status AS c_status
       FROM day_tasks t LEFT JOIN counters c ON c.id = t.counter_id
       WHERE t.local_date = ? AND t.routine_id IS NULL AND t.end_date IS NULL
       ORDER BY t.sort_order, t.created_at`,
      [fromDate],
    );
    const wanted = taskIds ? new Set(taskIds) : null;
    const source = wanted ? all.filter((r) => wanted.has(r.id)) : all;
    const room = TASKS_PER_DAY_MAX - (await countOn(tx, toDate));
    let order = await nextSortOrder(tx, toDate);
    let copied = 0;
    for (const r of source.slice(0, Math.max(0, room))) {
      const link = r.counter_id != null && r.c_status === 'active' ? r.counter_id : null;
      await tx.run(
        `INSERT INTO day_tasks (id, local_date, title, target, unit, counter_id, checkoff, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [newId(), toDate, r.title, r.target, r.unit, link, r.checkoff, order++, now, now],
      );
      copied += 1;
    }
    return { copied };
  });
}

/** Cheap read: does any routine still need placing on `date`? */
export async function routinesDue(db: SqlExecutor, date: CalendarDate): Promise<boolean> {
  const r = await db.get<{ x: number }>(
    'SELECT 1 AS x FROM task_routines WHERE last_planned_date < ? AND (end_date IS NULL OR end_date >= ?) LIMIT 1',
    [date, date],
  );
  return r != null;
}

/**
 * Places every task that repeats every day on `date`'s list, once (D-046):
 * fresh progress, in routine order, after anything already there. A link to a
 * Counter that is no longer active is left off that day's copy. Idempotent:
 * a routine already planned for `date` (or later) is skipped, and the unique
 * (routine_id, local_date) index refuses a second copy.
 */
export function planRoutines(
  db: AppDatabase,
  date: CalendarDate,
  now = Date.now(),
): Promise<{ placed: number }> {
  return writeTransaction(db, async (tx) => {
    if (date < localDateOf(now)) return { placed: 0 };
    const due = await tx.all<{
      id: string;
      title: string;
      target: number;
      unit: string;
      counter_id: string | null;
      checkoff: number;
      c_status: string | null;
    }>(
      `SELECT r.id, r.title, r.target, r.unit, r.counter_id, r.checkoff, c.status AS c_status
       FROM task_routines r LEFT JOIN counters c ON c.id = r.counter_id
       WHERE r.last_planned_date < ? AND (r.end_date IS NULL OR r.end_date >= ?)
       ORDER BY r.sort_order, r.created_at`,
      [date, date],
    );
    if (due.length === 0) return { placed: 0 };
    let room = TASKS_PER_DAY_MAX - (await countOn(tx, date));
    let order = await nextSortOrder(tx, date);
    let placed = 0;
    for (const r of due) {
      const exists = await tx.get<{ x: number }>(
        'SELECT 1 AS x FROM day_tasks WHERE routine_id = ? AND local_date = ?',
        [r.id, date],
      );
      if (!exists && room > 0) {
        const link = r.counter_id != null && r.c_status === 'active' ? r.counter_id : null;
        await tx.run(
          `INSERT INTO day_tasks (id, local_date, title, target, unit, counter_id, checkoff, sort_order, routine_id, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [newId(), date, r.title, r.target, r.unit, link, r.checkoff, order++, r.id, now, now],
        );
        room -= 1;
        placed += 1;
      }
      await tx.run('UPDATE task_routines SET last_planned_date = ? WHERE id = ?', [date, r.id]);
    }
    return { placed };
  });
}
