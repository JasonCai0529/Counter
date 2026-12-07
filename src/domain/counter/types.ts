import type { CalendarDate } from '../period/calendarDate';

export type CounterMode = 'tap' | 'amount';
export type CounterPeriod = 'daily' | 'weekly' | 'monthly' | 'lifetime';
export type CounterStatus = 'active' | 'completed' | 'archived';
/**
 * How a period reaches its target. `total`: everything recorded adds up.
 * `single`: one uninterrupted attempt must reach it on its own (10 push-ups
 * in a row, not 1 + 1 + 8), so a period's value is its best attempt.
 */
export type CounterGoal = 'total' | 'single';
/**
 * What an amount stands for. `time` Counters are Amount Counters whose
 * amounts are minutes, recorded by a start/stop timer (or typed as a
 * duration) and shown as time. Everything else — totals, one-go, history,
 * statistics, tasks — is the Amount machinery unchanged (D-039).
 *
 * `check` Counters are done or not done (D-041): no number to answer. Each
 * period is complete once — a Tap Counter with a target of 1 and no unit,
 * so periods, CEREMONY, history and tasks are the Tap machinery unchanged.
 */
export type CounterMeasure = 'count' | 'time' | 'check';
/** The unit a time Counter's amounts are stored in. */
export const TIME_UNIT = 'min';

export const COUNTER_MODES: readonly CounterMode[] = ['tap', 'amount'];
export const COUNTER_PERIODS: readonly CounterPeriod[] = ['daily', 'weekly', 'monthly', 'lifetime'];
export const COUNTER_STATUSES: readonly CounterStatus[] = ['active', 'completed', 'archived'];
export const COUNTER_GOALS: readonly CounterGoal[] = ['total', 'single'];

export type Counter = {
  id: string;
  title: string;
  mode: CounterMode;
  /** `single` Counters are always Amount mode with a target. */
  goal: CounterGoal;
  /** Null means no target: a first-class Counter with no percentage and no CEREMONY. */
  target: number | null;
  /** Empty string when the user gave no unit. Always `min` for time Counters. */
  unit: string;
  measure: CounterMeasure;
  /** A running timer session's start (epoch ms), or null. Time Counters only. */
  timerStartedAt: number | null;
  period: CounterPeriod;
  /** Immutable local creation date. Period edits never change it. */
  anchorDate: CalendarDate;
  status: CounterStatus;
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
  completedAt: number | null;
  archivedAt: number | null;
};

/** What the creation wizard and settings collect. */
export type CounterDraft = {
  title: string;
  mode: CounterMode;
  /** Defaults to `total`. */
  goal?: CounterGoal;
  /** Defaults to `count`. */
  measure?: CounterMeasure;
  target: number | null;
  unit: string;
  period: CounterPeriod;
};

export function isCounterMode(v: unknown): v is CounterMode {
  return v === 'tap' || v === 'amount';
}

export function isCounterPeriod(v: unknown): v is CounterPeriod {
  return v === 'daily' || v === 'weekly' || v === 'monthly' || v === 'lifetime';
}

export function isCounterGoal(v: unknown): v is CounterGoal {
  return v === 'total' || v === 'single';
}

export function isCounterMeasure(v: unknown): v is CounterMeasure {
  return v === 'count' || v === 'time' || v === 'check';
}

/** A Counter measured in time (a timer). */
export function isTimed(counter: { measure?: CounterMeasure }): boolean {
  return counter.measure === 'time';
}

/** A Counter that is simply completed, once per period (D-041). */
export function isCheck(counter: { measure?: CounterMeasure }): boolean {
  return counter.measure === 'check';
}

/** The target a check Counter's period is complete at. */
export const CHECK_TARGET = 1;

export function isSingleEffort(counter: Pick<Counter, 'goal'>): boolean {
  return counter.goal === 'single';
}

/**
 * Folds one more value into a period's measure: a running sum, or — for
 * one-go Counters — the best single attempt so far.
 */
export function combineMeasure(goal: CounterGoal, acc: number, value: number): number {
  return goal === 'single' ? Math.max(acc, value) : acc + value;
}

export function isCounterStatus(v: unknown): v is CounterStatus {
  return v === 'active' || v === 'completed' || v === 'archived';
}

export function hasTarget(counter: Pick<Counter, 'target'>): counter is { target: number } {
  return counter.target != null && counter.target > 0;
}
