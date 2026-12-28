import type { Counter } from '../counter/types';
import type { CalendarDate } from '../period/calendarDate';

/**
 * One item on a day's task list (D-035). It has a number to reach — or, for
 * a check task (D-041), it is simply done or not: target 1, no unit.
 */
export type DayTask = {
  id: string;
  localDate: CalendarDate;
  title: string;
  target: number;
  unit: string;
  /** Linked: progress is that Counter's measure on `localDate`. */
  counterId: string | null;
  /** Done or not, no number (D-041). */
  checkoff: boolean;
  sortOrder: number;
  /** Placed by a task that repeats every day (D-046); null for a one-off. */
  routineId: string | null;
  /**
   * A task that takes several days (D-051): it runs from `localDate` through
   * this day, inclusive, with one number for the whole run. Null: one day.
   */
  endDate: CalendarDate | null;
  createdAt: number;
  updatedAt: number;
};

export type DayTaskDraft = {
  title: string;
  target: number;
  unit: string;
  counterId: string | null;
  checkoff: boolean;
};

/** A task with its derived progress for the day. */
export type TaskProgress = {
  task: DayTask;
  /** Today's measure: sum of entries, or the best attempt for an in-one-go Counter. */
  progress: number;
  done: boolean;
  /** 0..1, capped. */
  fraction: number;
  /** Present while linked to a Counter that still exists. */
  counter: Pick<Counter, 'id' | 'title' | 'mode' | 'goal' | 'measure' | 'unit' | 'status'> | null;
  /** Entries a standalone task owns, newest first (empty for linked tasks). */
  entries: TaskEntry[];
  /** Where the shown day falls in a several-day task's run (D-051). */
  span: { day: number; days: number; endDate: CalendarDate } | null;
  /**
   * A repeating task's place on a later day, shown before the day arrives
   * (D-051). Not stored yet, so it can't be logged, edited or removed itself.
   */
  preview: boolean;
  /** A repeating task's last day, if it stops on one (D-051). */
  repeatUntil: CalendarDate | null;
};

export type TaskEntry = {
  id: string;
  taskId: string;
  value: number;
  loggedAt: number;
};

export type DayPlanSummary = {
  total: number;
  done: number;
  /** Mean of capped task fractions: partial work counts, overshoot doesn't hide a gap. */
  fraction: number;
  allDone: boolean;
};
