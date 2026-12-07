import type {
  CounterDraft,
  CounterGoal,
  CounterMeasure,
  CounterMode,
  CounterPeriod,
} from './types';
import {
  isCounterGoal,
  isCounterMeasure,
  isCounterMode,
  isCounterPeriod,
  CHECK_TARGET,
  TIME_UNIT,
} from './types';

export const TITLE_MAX = 60;
export const UNIT_MAX = 24;
/** Generous ceiling that still keeps sums far inside float precision. */
export const VALUE_MAX = 1_000_000_000;

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; error: string };

const ok = <T>(value: T): ValidationResult<T> => ({ ok: true, value });
const fail = <T>(error: string): ValidationResult<T> => ({ ok: false, error });

export function validateTitle(raw: string): ValidationResult<string> {
  const title = raw.trim().replace(/\s+/g, ' ');
  if (title.length === 0) return fail('Give this Counter a name.');
  if (title.length > TITLE_MAX) return fail(`Keep the name under ${TITLE_MAX} characters.`);
  return ok(title);
}

export function normalizeUnit(raw: string): ValidationResult<string> {
  const unit = raw.trim().replace(/\s+/g, ' ');
  if (unit.length > UNIT_MAX) return fail(`Keep the unit under ${UNIT_MAX} characters.`);
  return ok(unit);
}

/**
 * Parses a user-typed number. Accepts "," as a decimal separator because
 * iOS decimal pads in many locales produce one.
 */
export function parseUserNumber(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s/g, '').replace(',', '.');
  if (cleaned === '' || !/^\d*\.?\d*$/.test(cleaned) || cleaned === '.') return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

/** Empty input means "no target". Anything typed must be a positive finite number. */
export function parseTarget(raw: string): ValidationResult<number | null> {
  if (raw.trim() === '') return ok(null);
  const n = parseUserNumber(raw);
  if (n == null || n <= 0) return fail('A target must be a number above zero, or left empty.');
  if (n > VALUE_MAX) return fail('That target is larger than Counter supports.');
  return ok(n);
}

export function validateTarget(target: number | null): ValidationResult<number | null> {
  if (target == null) return ok(null);
  if (!Number.isFinite(target) || target <= 0) return fail('A target must be above zero.');
  if (target > VALUE_MAX) return fail('That target is larger than Counter supports.');
  return ok(target);
}

export function validateDraft(draft: {
  title: string;
  mode: CounterMode | string;
  goal?: CounterGoal | string;
  measure?: CounterMeasure | string;
  target: number | null;
  unit: string;
  period: CounterPeriod | string;
}): ValidationResult<CounterDraft & { goal: CounterGoal; measure: CounterMeasure }> {
  const title = validateTitle(draft.title);
  if (!title.ok) return title;
  if (!isCounterMode(draft.mode)) return fail('Choose how to count.');
  const goal = draft.goal ?? 'total';
  if (!isCounterGoal(goal)) return fail('Choose how to count.');
  if (goal === 'single') {
    // One attempt is typed in whole; a single tap can never be "in one go".
    if (draft.mode !== 'amount') return fail('In-one-go Counters record an amount per attempt.');
    if (draft.target == null) return fail('Set the number to reach in one go.');
  }
  const measure = draft.measure ?? 'count';
  if (!isCounterMeasure(measure)) return fail('Choose how to count.');
  // Done or not: one tap completes the period. No target or unit to ask for.
  if (measure === 'check') {
    if (!isCounterPeriod(draft.period)) return fail('Choose how progress is measured.');
    return ok({
      title: title.value,
      mode: 'tap',
      goal: 'total',
      measure,
      target: CHECK_TARGET,
      unit: '',
      period: draft.period,
    });
  }
  // A timer records amounts of time: Amount mode, always in minutes.
  if (measure === 'time' && draft.mode !== 'amount') return fail('Timers record amounts of time.');
  if (!isCounterPeriod(draft.period)) return fail('Choose how progress is measured.');
  const target = validateTarget(draft.target);
  if (!target.ok) return target;
  const unit = measure === 'time' ? ok(TIME_UNIT) : normalizeUnit(draft.unit);
  if (!unit.ok) return unit;
  return ok({
    title: title.value,
    mode: draft.mode,
    goal,
    measure,
    target: target.value,
    unit: unit.value,
    period: draft.period,
  });
}
