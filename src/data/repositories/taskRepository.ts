import { type CalendarDate, localDateOf } from '../../domain/period/calendarDate';
import { newId } from '../../domain/progress/ids';
import { validateValue } from '../../domain/progress/rules';
import { TASKS_PER_DAY_MAX, validateTaskDraft } from '../../domain/tasks/rules';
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

/** Earlier days are a record of what happened: only today (or later) changes. */
function assertEditable(date: CalendarDate, now: number) {
  if (date < localDateOf(now)) throw new AppError('task_past');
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
  const r = await tx.get<{ n: number }>(
    'SELECT COUNT(*) AS n FROM day_tasks WHERE local_date = ?',
    [date],
  );
  return r?.n ?? 0;
}

async function nextSortOrder(tx: SqlExecutor, date: CalendarDate): Promise<number> {
  const r = await tx.get<{ m: number | null }>(
    'SELECT MAX(sort_order) AS m FROM day_tasks WHERE local_date = ?',
    [date],
  );
  return (r?.m ?? -1) + 1;
}

/** New tasks go to the end of the day's list, in the order they were planned. */
export function createTask(
  db: AppDatabase,
  date: CalendarDate,
  input: TaskDraftInput,
  now = Date.now(),
): Promise<DayTask> {
  return writeTransaction(db, async (tx) => {
    assertEditable(date, now);
    const d = validate(input);
    await assertLinkable(tx, d.counterId);
    if ((await countOn(tx, date)) >= TASKS_PER_DAY_MAX) throw new AppError('task_limit');
    const id = newId();
    await tx.run(
      `INSERT INTO day_tasks (id, local_date, title, target, unit, counter_id, checkoff, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        date,
        d.title,
        d.target,
        d.unit,
        d.counterId,
        d.checkoff ? 1 : 0,
        await nextSortOrder(tx, date),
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
): Promise<DayTask> {
  return writeTransaction(db, async (tx) => {
    const current = await loadTask(tx, id);
    assertEditable(current.localDate, now);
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
    await tx.run(
      'UPDATE day_tasks SET title = ?, target = ?, unit = ?, counter_id = ?, checkoff = ?, updated_at = ? WHERE id = ?',
      [d.title, d.target, d.unit, d.counterId, d.checkoff ? 1 : 0, now, id],
    );
    return loadTask(tx, id);
  });
}

/** Removes the task and its own entries. A linked Counter's entries are untouched. */
export function deleteTask(db: AppDatabase, id: string, now = Date.now()) {
  return writeTransaction(db, async (tx) => {
    const current = await loadTask(tx, id);
    assertEditable(current.localDate, now);
    await tx.run('DELETE FROM day_tasks WHERE id = ?', [id]);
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
        'UPDATE day_tasks SET sort_order = ?, updated_at = ? WHERE id = ? AND local_date = ?',
        [i++, now, id, date],
      );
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
    if (task.localDate !== localDateOf(now)) throw new AppError('task_past');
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
 * progress. A link to a Counter that is no longer active is dropped.
 */
export function copyTaskList(
  db: AppDatabase,
  fromDate: CalendarDate,
  toDate: CalendarDate,
  now = Date.now(),
): Promise<{ copied: number }> {
  return writeTransaction(db, async (tx) => {
    assertEditable(toDate, now);
    const source = await tx.all<TaskRow & { c_status: string | null }>(
      `SELECT ${TASK_COLUMNS.split(', ')
        .map((c) => `t.${c}`)
        .join(', ')}, c.status AS c_status
       FROM day_tasks t LEFT JOIN counters c ON c.id = t.counter_id
       WHERE t.local_date = ? ORDER BY t.sort_order, t.created_at`,
      [fromDate],
    );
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
