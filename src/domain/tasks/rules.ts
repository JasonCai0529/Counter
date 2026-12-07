import {
  TITLE_MAX,
  type ValidationResult,
  normalizeUnit,
  validateTarget,
} from '../counter/validation';
import type { DayPlanSummary, DayTaskDraft, TaskProgress } from './types';

/** A day's list stays a short, readable plan. */
export const TASKS_PER_DAY_MAX = 20;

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
