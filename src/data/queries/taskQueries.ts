import {
  isCounterGoal,
  isCounterMeasure,
  isCounterMode,
  isCounterStatus,
} from '../../domain/counter/types';
import { addDays, type CalendarDate, startOfLocalDate } from '../../domain/period/calendarDate';
import { isTaskDone, spanPosition, summarizeDay, taskFraction } from '../../domain/tasks/rules';
import type { TaskEntry, TaskProgress } from '../../domain/tasks/types';
import type { SqlExecutor } from '../database/types';
import { COUNTER_MEASURE_SQL, type TaskRow, toTask } from '../mappers';
import type { TaskDayReadModel, TaskHistoryDay, UpcomingDay } from './readModels';

type ProgressRow = TaskRow & {
  c_title: string | null;
  c_mode: string | null;
  c_goal: string | null;
  c_measure: string | null;
  c_unit: string | null;
  c_status: string | null;
  r_end: string | null;
  progress: number;
};

/**
 * Each task's measure as of the end of the shown day, in one query. A linked
 * task reads its Counter's entries from its first day through the shown day
 * (best attempt for in-one-go); a standalone task sums its own entries logged
 * before the day ended. For a one-day task that is simply its day; a
 * several-day task builds up across its run (D-051). Correlated subqueries
 * ride the (counter_id, local_date) and (task_id) indexes; a day holds at
 * most 20 tasks. Parameters: end of the day (ms), the day, the day.
 */
const PROGRESS_SELECT = `
  SELECT t.id, t.local_date, t.title, t.target, t.unit, t.counter_id, t.checkoff, t.sort_order, t.routine_id, t.end_date, t.created_at, t.updated_at,
    c.title AS c_title, c.mode AS c_mode, c.goal AS c_goal, ${COUNTER_MEASURE_SQL} AS c_measure, c.unit AS c_unit, c.status AS c_status,
    r.end_date AS r_end,
    CASE
      WHEN t.counter_id IS NULL THEN
        (SELECT COALESCE(SUM(value), 0) FROM day_task_entries WHERE task_id = t.id AND logged_at < ?)
      WHEN c.goal = 'single' THEN
        (SELECT COALESCE(MAX(value), 0) FROM entries WHERE counter_id = t.counter_id
           AND local_date BETWEEN t.local_date AND MIN(COALESCE(t.end_date, t.local_date), ?))
      ELSE
        (SELECT COALESCE(SUM(value), 0) FROM entries WHERE counter_id = t.counter_id
           AND local_date BETWEEN t.local_date AND MIN(COALESCE(t.end_date, t.local_date), ?))
    END AS progress
  FROM day_tasks t LEFT JOIN counters c ON c.id = t.counter_id
    LEFT JOIN task_routines r ON r.id = t.routine_id`;

/** On `date`'s list: one-day tasks of that date and runs that cover it. */
const ON_DAY = 't.local_date <= ? AND COALESCE(t.end_date, t.local_date) >= ?';

type CounterBits = Pick<
  ProgressRow,
  'c_title' | 'c_mode' | 'c_goal' | 'c_measure' | 'c_unit' | 'c_status'
>;

function counterOf(id: string | null, r: CounterBits): TaskProgress['counter'] {
  if (id == null || r.c_title == null) return null;
  return {
    id,
    title: r.c_title,
    mode: isCounterMode(r.c_mode) ? r.c_mode : 'tap',
    goal: isCounterGoal(r.c_goal) ? r.c_goal : 'total',
    measure: isCounterMeasure(r.c_measure) ? r.c_measure : 'count',
    unit: r.c_unit ?? '',
    status: isCounterStatus(r.c_status) ? r.c_status : 'active',
  };
}

function toProgress(r: ProgressRow, entries: TaskEntry[], date: CalendarDate): TaskProgress {
  const task = toTask(r);
  const counter = counterOf(task.counterId, r);
  const progress = r.progress ?? 0;
  return {
    task: counter ? { ...task, unit: r.c_unit ?? task.unit } : task,
    progress,
    done: isTaskDone(progress, task.target),
    fraction: taskFraction(progress, task.target),
    counter,
    entries,
    span: spanPosition(task, date),
    preview: false,
    repeatUntil: r.r_end ?? null,
  };
}

/** The stored tasks on `date`'s list, each measured as of the end of that day. */
async function loadDay(db: SqlExecutor, date: CalendarDate): Promise<TaskProgress[]> {
  const endOfDay = startOfLocalDate(addDays(date, 1));
  const [rows, entries] = await Promise.all([
    db.all<ProgressRow>(
      `${PROGRESS_SELECT} WHERE ${ON_DAY} ORDER BY t.sort_order ASC, t.local_date ASC, t.created_at ASC`,
      [endOfDay, date, date, date, date],
    ),
    db.all<{ id: string; task_id: string; value: number; logged_at: number }>(
      `SELECT e.id, e.task_id, e.value, e.logged_at FROM day_task_entries e
       JOIN day_tasks t ON t.id = e.task_id WHERE ${ON_DAY} AND e.logged_at < ?
       ORDER BY e.logged_at DESC, e.id DESC`,
      [date, date, endOfDay],
    ),
  ]);
  const byTask = new Map<string, TaskEntry[]>();
  for (const e of entries) {
    const list = byTask.get(e.task_id) ?? [];
    list.push({ id: e.id, taskId: e.task_id, value: e.value, loggedAt: e.logged_at });
    byTask.set(e.task_id, list);
  }
  return rows.map((r) => toProgress(r, byTask.get(r.id) ?? [], date));
}

/**
 * Tasks that repeat every day, as they will appear on a later day's list
 * (D-051): not stored until that day arrives (D-046), so they show as
 * previews, after the day's own tasks. Links to Counters that are no longer
 * active are left off, as placement would.
 */
async function routinePreviews(db: SqlExecutor, date: CalendarDate): Promise<TaskProgress[]> {
  const rows = await db.all<
    {
      id: string;
      title: string;
      target: number;
      unit: string;
      counter_id: string | null;
      checkoff: number;
      sort_order: number;
      end_date: string | null;
      created_at: number;
      updated_at: number;
    } & CounterBits
  >(
    `SELECT r.id, r.title, r.target, r.unit, r.counter_id, r.checkoff, r.sort_order, r.end_date, r.created_at, r.updated_at,
       c.title AS c_title, c.mode AS c_mode, c.goal AS c_goal, ${COUNTER_MEASURE_SQL} AS c_measure, c.unit AS c_unit, c.status AS c_status
     FROM task_routines r LEFT JOIN counters c ON c.id = r.counter_id
     WHERE r.last_planned_date < ? AND (r.end_date IS NULL OR r.end_date >= ?)
       AND NOT EXISTS (SELECT 1 FROM day_tasks d WHERE d.routine_id = r.id AND d.local_date = ?)
     ORDER BY r.sort_order, r.created_at`,
    [date, date, date],
  );
  return rows.map((r) => {
    const active = r.counter_id != null && r.c_status === 'active';
    const counter = active ? counterOf(r.counter_id, r) : null;
    return {
      task: {
        id: `routine-${r.id}`,
        localDate: date,
        title: r.title,
        target: r.target,
        unit: counter ? counter.unit : (r.unit ?? ''),
        counterId: counter?.id ?? null,
        checkoff: r.checkoff === 1,
        sortOrder: r.sort_order,
        routineId: r.id,
        endDate: null,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      },
      progress: 0,
      done: false,
      fraction: 0,
      counter,
      entries: [],
      span: null,
      preview: true,
      repeatUntil: r.end_date ?? null,
    };
  });
}

/**
 * One day's list, plus the most recent earlier list it could be repeated
 * from. Only one-day one-offs count there: tasks that repeat every day place
 * themselves (D-046), and several-day tasks run on their own (D-051). A day
 * after `today` also shows the repeating tasks it will get.
 */
export async function getTaskDay(
  db: SqlExecutor,
  date: CalendarDate,
  today?: CalendarDate,
): Promise<TaskDayReadModel> {
  const [stored, previews, previous] = await Promise.all([
    loadDay(db, date),
    today != null && date > today ? routinePreviews(db, date) : Promise.resolve([]),
    db.get<{ local_date: string; n: number }>(
      `SELECT local_date, COUNT(*) AS n FROM day_tasks
       WHERE local_date < ? AND routine_id IS NULL AND end_date IS NULL
       GROUP BY local_date ORDER BY local_date DESC LIMIT 1`,
      [date],
    ),
  ]);
  const tasks = [...stored, ...previews];
  return {
    date,
    tasks,
    summary: summarizeDay(tasks),
    previous: previous ? { date: previous.local_date, count: previous.n } : null,
  };
}

export const TASK_HISTORY_DAYS = 14;

/**
 * Earlier days that had a list, newest first, each with how it went. A
 * several-day task puts every day of its run on the record, each measured as
 * of that day (D-051).
 */
export async function getTaskHistory(
  db: SqlExecutor,
  before: CalendarDate,
  limit = TASK_HISTORY_DAYS,
): Promise<TaskHistoryDay[]> {
  const [oneDay, runs] = await Promise.all([
    db.all<{ local_date: string }>(
      `SELECT DISTINCT local_date FROM day_tasks WHERE local_date < ? AND end_date IS NULL
       ORDER BY local_date DESC LIMIT ?`,
      [before, limit],
    ),
    db.all<{ local_date: string; end_date: string }>(
      'SELECT local_date, end_date FROM day_tasks WHERE end_date IS NOT NULL AND local_date < ?',
      [before],
    ),
  ]);
  const dates = new Set(oneDay.map((d) => d.local_date));
  const yesterday = addDays(before, -1);
  for (const r of runs) {
    let d = r.end_date < yesterday ? r.end_date : yesterday;
    for (let i = 0; i < limit && d >= r.local_date; i += 1, d = addDays(d, -1)) dates.add(d);
  }
  const newest = [...dates].sort().reverse().slice(0, limit);
  const days = await Promise.all(newest.map((date) => loadDay(db, date)));
  return newest.map((date, i) => {
    const list = days[i]!;
    return { date, titles: list.map((t) => t.task.title), summary: summarizeDay(list) };
  });
}

export const UPCOMING_DAYS = 14;

/**
 * The days ahead (D-051): tomorrow always, then each later day where a task
 * starts, soonest first. Each lists what is on it so far: its own tasks and
 * runs that cover it, and how many repeating tasks it will get.
 */
export async function getUpcomingDays(
  db: SqlExecutor,
  today: CalendarDate,
  limit = UPCOMING_DAYS,
): Promise<UpcomingDay[]> {
  const tomorrow = addDays(today, 1);
  const later = await db.all<{ local_date: string }>(
    'SELECT DISTINCT local_date FROM day_tasks WHERE local_date > ? ORDER BY local_date LIMIT ?',
    [tomorrow, limit - 1],
  );
  const dates = [tomorrow, ...later.map((d) => d.local_date)];
  return Promise.all(
    dates.map(async (date) => {
      const [titles, repeating] = await Promise.all([
        db.all<{ title: string }>(
          `SELECT t.title FROM day_tasks t WHERE ${ON_DAY} ORDER BY t.sort_order, t.created_at`,
          [date, date],
        ),
        db.get<{ n: number }>(
          `SELECT COUNT(*) AS n FROM task_routines r
           WHERE r.last_planned_date < ? AND (r.end_date IS NULL OR r.end_date >= ?)
             AND NOT EXISTS (SELECT 1 FROM day_tasks d WHERE d.routine_id = r.id AND d.local_date = ?)`,
          [date, date, date],
        ),
      ]);
      return { date, titles: titles.map((t) => t.title), repeating: repeating?.n ?? 0 };
    }),
  );
}
