import {
  TITLE_MAX,
  type ValidationResult,
  normalizeUnit,
  validateTarget,
} from '../counter/validation';
import { addDays, type CalendarDate, daysBetween } from '../period/calendarDate';
import type { DayPlanSummary, DayTask, DayTaskDraft, TaskProgress } from './types';

/** A day's list stays a short, readable plan. */
export const TASKS_PER_DAY_MAX = 20;

/** How far ahead a task can be planned, and the longest a run can be (D-051). */
export const PLAN_AHEAD_DAYS = 365;
export const TASK_SPAN_MAX_DAYS = 366;

/** The last day a task is on a list: its start for a one-day task. */
export function lastDayOf(task: Pick<DayTask, 'localDate' | 'endDate'>): CalendarDate {
  return task.endDate ?? task.localDate;
}

/** Whether a task is on `date`'s list. */
export function isOnDay(task: Pick<DayTask, 'localDate' | 'endDate'>, date: CalendarDate): boolean {
  return task.localDate <= date && lastDayOf(task) >= date;
}

/** Days in a run, start and finish included. */
export function spanDays(start: CalendarDate, end: CalendarDate): number {
  return daysBetween(start, end) + 1;
}

/** "Day 3 of 7" for a several-day task shown on `date`; null for a one-day task. */
export function spanPosition(
  task: Pick<DayTask, 'localDate' | 'endDate'>,
  date: CalendarDate,
): TaskProgress['span'] {
  if (task.endDate == null) return null;
  return {
    day: daysBetween(task.localDate, date) + 1,
    days: spanDays(task.localDate, task.endDate),
    endDate: task.endDate,
  };
}

/**
 * When a task runs (D-051): it starts today or later, within the planning
 * horizon. A several-day task finishes after it starts, within the longest
 * run. Pass `started` for a task already under way: its start can't move,
 * and its finish can't be moved before today.
 */
export function validateSchedule(
  input: { start: CalendarDate; end: CalendarDate | null },
  today: CalendarDate,
  started = false,
): ValidationResult<{ start: CalendarDate; end: CalendarDate | null }> {
  const { start, end } = input;
  if (!started) {
    if (start < today) return fail('Pick today or a later day.');
    if (start > addDays(today, PLAN_AHEAD_DAYS)) return fail('Plan up to a year ahead.');
  }
  if (end == null) {
    if (started && start < today) return fail('This task is under way. Pick a finish day.');
    return { ok: true, value: { start, end: null } };
  }
  if (end <= start) return fail('Finish after the day it starts.');
  if (end < today) return fail('Pick today or a later finish day.');
  if (spanDays(start, end) > TASK_SPAN_MAX_DAYS) return fail('Keep it to a year at most.');
  return { ok: true, value: { start, end } };
}

const fail = <T>(error: string): ValidationResult<T> => ({ ok: false, error });

export function validateTaskTitle(raw: string): ValidationResult<string> {
  const title = raw.trim().replace(/\s+/g, ' ');
  if (title.length === 0) return fail('Give this task a name.');
  if (title.length > TITLE_MAX) return fail(`Keep the name under ${TITLE_MAX} characters.`);
  return { ok: true, value: title };
}

export function validateTaskDraft(draft: {
  title: string;
  target: number | null;
  unit: string;
  counterId: string | null;
  checkoff?: boolean;
}): ValidationResult<DayTaskDraft> {
  const title = validateTaskTitle(draft.title);
  if (!title.ok) return title;
  // Done or not: nothing to count, so nothing to ask (D-041).
  if (draft.checkoff) {
    return {
      ok: true,
      value: {
        title: title.value,
        target: 1,
        unit: '',
        counterId: draft.counterId,
        checkoff: true,
      },
    };
  }
  if (draft.target == null) return fail('Set how much to do today.');
  const target = validateTarget(draft.target);
  if (!target.ok) return target;
  const unit = normalizeUnit(draft.unit);
  if (!unit.ok) return unit;
  return {
    ok: true,
    value: {
      title: title.value,
      target: target.value!,
      unit: unit.value,
      counterId: draft.counterId,
      checkoff: false,
    },
  };
}

export function taskFraction(progress: number, target: number): number {
  if (!(target > 0)) return 0;
  return Math.max(0, Math.min(1, progress / target));
}

export function isTaskDone(progress: number, target: number): boolean {
  return target > 0 && progress >= target;
}

/** What is left to finish, never negative. */
export function remaining(progress: number, target: number): number {
  return Math.max(0, target - progress);
}

export function summarizeDay(
  tasks: readonly Pick<TaskProgress, 'done' | 'fraction'>[],
): DayPlanSummary {
  const total = tasks.length;
  const done = tasks.filter((t) => t.done).length;
  const fraction = total === 0 ? 0 : tasks.reduce((s, t) => s + t.fraction, 0) / total;
  return { total, done, fraction, allDone: total > 0 && done === total };
}

/**
 * True exactly when this change completed the whole list — the moment the
 * list acknowledges, once, not on every later add.
 */
export function completedTheDay(before: DayPlanSummary, after: DayPlanSummary): boolean {
  return !before.allDone && after.allDone;
}
