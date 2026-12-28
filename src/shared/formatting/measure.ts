import type { CounterGoal, CounterMeasure, CounterMode } from '../../domain/counter/types';
import { formatDuration, speakDuration } from './duration';
import { formatEntryValue, formatValue } from './numbers';

/** Enough of a Counter to say what its numbers mean. */
export type Measured = {
  mode?: CounterMode;
  measure?: CounterMeasure;
  unit: string;
  goal?: CounterGoal;
  target?: number | null;
};

const timed = (c: Measured) => c.measure === 'time';
const check = (c: Measured) => c.measure === 'check';

/** A check Counter's period (D-041): done, or not yet. */
export function doneText(n: number): string {
  return n >= 1 ? 'Done' : 'Not done yet';
}

/** How many periods a check Counter was done in: "Done 12 times". */
export function timesDone(n: number): string {
  return n === 1 ? 'Done once' : `Done ${formatValue(n)} times`;
}

/** "1h 25m" for a timer, "85 min" / "12 reps" / "7" otherwise. */
export function amountText(c: Measured, n: number): string {
  if (timed(c)) return formatDuration(n);
  if (check(c)) return doneText(n);
  return c.unit ? `${formatValue(n)} ${c.unit}` : formatValue(n);
}

/** "1h 25m of 2h", "85 of 120 min", "7" — against the target when there is one. */
export function amountOfTarget(c: Measured, n: number): string {
  if (check(c)) return doneText(n);
  if (timed(c))
    return c.target != null
      ? `${formatDuration(n)} of ${formatDuration(c.target)}`
      : formatDuration(n);
  const unit = c.unit ? ` ${c.unit}` : '';
  return c.target != null
    ? `${formatValue(n)} of ${formatValue(c.target)}${unit}`
    : `${formatValue(n)}${unit}`;
}

/** An entry in a list: "+25m" for a timer (or "25m" for a one-go session). */
export function entryText(c: Measured, value: number): string {
  if (timed(c)) return c.goal === 'single' ? formatDuration(value) : `+${formatDuration(value)}`;
  if (check(c)) return 'Done';
  // A tap is one of whatever the unit is: "+1", never "+1 sessions".
  if (c.mode === 'tap') return `+${formatValue(value)}`;
  return formatEntryValue(value, c.unit, c.goal ?? 'total');
}

/**
 * entryText split for display: the amount ("+33") and its unit ("balls"),
 * so a list can set the unit apart. Joined with a space they equal entryText.
 */
export function entryParts(c: Measured, value: number): { amount: string; unit: string } {
  const text = entryText(c, value);
  const unit = !timed(c) && !check(c) && c.mode !== 'tap' ? c.unit : '';
  return unit && text.endsWith(` ${unit}`)
    ? { amount: text.slice(0, -(unit.length + 1)), unit }
    : { amount: text, unit: '' };
}

/** For VoiceOver: "1 hour 25 minutes", "85 min". */
export function spokenAmount(c: Measured, n: number): string {
  return timed(c) ? speakDuration(n) : amountText(c, n);
}

/** How a Counter's bare numbers are written: durations for a timer. */
export function numberFormat(c: Measured): (n: number) => string {
  return timed(c) ? formatDuration : formatValue;
}

/** The unit shown beside a number; a timer's numbers carry their own. */
export function displayUnit(c: Measured): string {
  return timed(c) ? '' : c.unit;
}
