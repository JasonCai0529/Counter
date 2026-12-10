import {
  isCounterGoal,
  isCounterMeasure,
  isCounterMode,
  isCounterStatus,
} from '../../domain/counter/types';
import type { CalendarDate } from '../../domain/period/calendarDate';
import { isTaskDone, summarizeDay, taskFraction } from '../../domain/tasks/rules';
import type { TaskEntry, TaskProgress } from '../../domain/tasks/types';
import type { SqlExecutor, SqlValue } from '../database/types';
import { COUNTER_MEASURE_SQL, type TaskRow, toTask } from '../mappers';
import type { TaskDayReadModel, TaskHistoryDay } from './readModels';

type ProgressRow = TaskRow & {
  c_title: string | null;
  c_mode: string | null;
  c_goal: string | null;
  c_measure: string | null;
  c_unit: string | null;
  c_status: string | null;
  progress: number;
};

/**
 * Each task's measure for its own day, in one query: a linked task reads its
 * Counter's entries on that date (best attempt for in-one-go), a standalone
 * task sums its own entries. Correlated subqueries ride the
 * (counter_id, local_date) and (task_id) indexes; a day holds at most 20 tasks.
 */
const PROGRESS_SELECT = `
  SELECT t.id, t.local_date, t.title, t.target, t.unit, t.counter_id, t.checkoff, t.sort_order, t.routine_id, t.created_at, t.updated_at,
    c.title AS c_title, c.mode AS c_mode, c.goal AS c_goal, ${COUNTER_MEASURE_SQL} AS c_measure, c.unit AS c_unit, c.status AS c_status,
    CASE
      WHEN t.counter_id IS NULL THEN
        (SELECT COALESCE(SUM(value), 0) FROM day_task_entries WHERE task_id = t.id)
      WHEN c.goal = 'single' THEN
        (SELECT COALESCE(MAX(value), 0) FROM entries WHERE counter_id = t.counter_id AND local_date = t.local_date)
      ELSE
        (SELECT COALESCE(SUM(value), 0) FROM entries WHERE counter_id = t.counter_id AND local_date = t.local_date)
    END AS progress
  FROM day_tasks t LEFT JOIN counters c ON c.id = t.counter_id`;

function toProgress(r: ProgressRow, entries: TaskEntry[]): TaskProgress {
  const task = toTask(r);
  const linked = task.counterId != null && r.c_title != null;
  const progress = r.progress ?? 0;
  return {
    task: linked ? { ...task, unit: r.c_unit ?? task.unit } : task,
    progress,
    done: isTaskDone(progress, task.target),
    fraction: taskFraction(progress, task.target),
    counter: linked
      ? {
          id: task.counterId!,
          title: r.c_title!,
          mode: isCounterMode(r.c_mode) ? r.c_mode : 'tap',
          goal: isCounterGoal(r.c_goal) ? r.c_goal : 'total',
          measure: isCounterMeasure(r.c_measure) ? r.c_measure : 'count',
          unit: r.c_unit ?? '',
          status: isCounterStatus(r.c_status) ? r.c_status : 'active',
        }
      : null,
    entries,
  };
}

async function loadRange(
  db: SqlExecutor,
  where: string,
  params: readonly SqlValue[],
): Promise<TaskProgress[]> {
  const [rows, entries] = await Promise.all([
    db.all<ProgressRow>(
      `${PROGRESS_SELECT} WHERE ${where} ORDER BY t.local_date DESC, t.sort_order ASC, t.created_at ASC`,
      params,
    ),
    db.all<{ id: string; task_id: string; value: number; logged_at: number }>(
      `SELECT e.id, e.task_id, e.value, e.logged_at FROM day_task_entries e
       JOIN day_tasks t ON t.id = e.task_id WHERE ${where}
       ORDER BY e.logged_at DESC, e.id DESC`,
      params,
    ),
  ]);
  const byTask = new Map<string, TaskEntry[]>();
  for (const e of entries) {
    const list = byTask.get(e.task_id) ?? [];
    list.push({ id: e.id, taskId: e.task_id, value: e.value, loggedAt: e.logged_at });
    byTask.set(e.task_id, list);
  }
  return rows.map((r) => toProgress(r, byTask.get(r.id) ?? []));
}

/**
 * One day's list, plus the most recent earlier list it could be repeated
 * from. Only one-off tasks count there: tasks that repeat every day place
 * themselves (D-046).
 */
export async function getTaskDay(db: SqlExecutor, date: CalendarDate): Promise<TaskDayReadModel> {
  const [tasks, previous] = await Promise.all([
    loadRange(db, 't.local_date = ?', [date]),
    db.get<{ local_date: string; n: number }>(
      `SELECT local_date, COUNT(*) AS n FROM day_tasks WHERE local_date < ? AND routine_id IS NULL
       GROUP BY local_date ORDER BY local_date DESC LIMIT 1`,
      [date],
    ),
  ]);
  return {
    date,
    tasks,
    summary: summarizeDay(tasks),
    previous: previous ? { date: previous.local_date, count: previous.n } : null,
  };
}

export const TASK_HISTORY_DAYS = 14;

/** Earlier days that had a list, newest first, each with how it went. */
export async function getTaskHistory(
  db: SqlExecutor,
  before: CalendarDate,
  limit = TASK_HISTORY_DAYS,
): Promise<TaskHistoryDay[]> {
  const dates = await db.all<{ local_date: string }>(
    'SELECT DISTINCT local_date FROM day_tasks WHERE local_date < ? ORDER BY local_date DESC LIMIT ?',
    [before, limit],
  );
  if (dates.length === 0) return [];
  const oldest = dates[dates.length - 1]!.local_date;
  const tasks = await loadRange(db, 't.local_date >= ? AND t.local_date < ?', [oldest, before]);
  const byDate = new Map<string, TaskProgress[]>();
  for (const t of tasks) {
    const list = byDate.get(t.task.localDate) ?? [];
    list.push(t);
    byDate.set(t.task.localDate, list);
  }
  return dates.map(({ local_date }) => {
    const list = byDate.get(local_date) ?? [];
    return { date: local_date, titles: list.map((t) => t.task.title), summary: summarizeDay(list) };
  });
}
