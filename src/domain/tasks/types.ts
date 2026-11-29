import type { Counter } from '../counter/types';
import type { CalendarDate } from '../period/calendarDate';

/**
 * One item on a day's task list (D-035). It always has a number to reach:
 * the list is a plan of progress, not a checklist of chores.
 */
export type DayTask = {
  id: string;
  localDate: CalendarDate;
  title: string;
  target: number;
  unit: string;
  /** Linked: progress is that Counter's measure on `localDate`. */
  counterId: string | null;
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
};

export type DayTaskDraft = {
  title: string;
  target: number;
  unit: string;
  counterId: string | null;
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
