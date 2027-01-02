import {
  COUNTER_PERIODS,
  type CounterGoal,
  type CounterMeasure,
  type CounterMode,
} from '../../domain/counter/types';
import {
  PERIOD_DESCRIPTION,
  PERIOD_LABEL,
  REPEAT_DESCRIPTION,
  REPEAT_LABEL,
} from '../../domain/period/format';
import type { DurationParts } from '../../shared/components';
import { minutesFromParts } from '../../shared/formatting/duration';

/** What the "How do you want to count?" question chooses: a mode, a goal and a measure. */
export type CountStyle = 'tap' | 'amount' | 'timer' | 'single' | 'complete';

export const COUNT_STYLE_LABEL: Record<CountStyle, string> = {
  tap: 'One tap at a time',
  amount: 'Enter an amount',
  timer: 'Time it',
  single: 'In one go',
  complete: 'Just complete it',
};

/** A timer may also be "in one sitting": its goal, not its style. */
export function countStyleOf(c: {
  mode: CounterMode;
  goal: CounterGoal;
  measure?: CounterMeasure;
}): CountStyle {
  if (c.measure === 'time') return 'timer';
  if (c.measure === 'check') return 'complete';
  return c.goal === 'single' ? 'single' : c.mode;
}

export function fromCountStyle(
  style: CountStyle,
  oneSitting = false,
): { mode: CounterMode; goal: CounterGoal; measure: CounterMeasure } {
  if (style === 'timer')
    return { mode: 'amount', goal: oneSitting ? 'single' : 'total', measure: 'time' };
  if (style === 'complete') return { mode: 'tap', goal: 'total', measure: 'check' };
  return style === 'single'
    ? { mode: 'amount', goal: 'single', measure: 'count' }
    : { mode: style, goal: 'total', measure: 'count' };
}

/**
 * A timer's target, typed as hours and minutes; empty means no target. In
 * one sitting needs one.
 */
export function timeTarget(
  parts: DurationParts,
  oneSitting: boolean,
): { ok: true; value: number | null } | { ok: false; error: string } {
  const minutes = minutesFromParts(parts.hours, parts.minutes);
  if (minutes == null && (parts.hours + parts.minutes).replace(/0/g, '') !== '')
    return { ok: false, error: 'Enter whole hours and minutes.' };
  if (minutes == null && oneSitting)
    return { ok: false, error: 'Set how long one sitting should be.' };
  return { ok: true, value: minutes };
}

export const PERIOD_OPTIONS = COUNTER_PERIODS.map((p) => ({
  value: p,
  title: PERIOD_LABEL[p],
  detail: PERIOD_DESCRIPTION[p],
}));

/** Something you just complete repeats — or happens once (D-041). */
export const REPEAT_OPTIONS = COUNTER_PERIODS.map((p) => ({
  value: p,
  title: REPEAT_LABEL[p],
  detail: REPEAT_DESCRIPTION[p],
}));
