import {
  type Counter,
  isCounterGoal,
  isCounterMeasure,
  isCounterMode,
  isCounterPeriod,
  isCounterStatus,
} from '../domain/counter/types';
import type { ProgressEntry } from '../domain/progress/types';
import type { CounterReminder } from '../domain/reminder/types';
import type { CounterReward } from '../domain/reward/types';
import type { DayTask } from '../domain/tasks/types';

export type CounterRow = {
  id: string;
  title: string;
  mode: string;
  goal: string;
  target: number | null;
  unit: string;
  measure: string;
  /** 1 for a done-or-not Counter (D-041); its `measure` column reads 'count'. */
  checkoff: number;
  timer_started_at: number | null;
  period: string;
  anchor_date: string;
  status: string;
  sort_order: number;
  created_at: number;
  updated_at: number;
  completed_at: number | null;
  archived_at: number | null;
};

export const COUNTER_COLUMNS =
  'id, title, mode, goal, target, unit, measure, checkoff, timer_started_at, period, anchor_date, status, sort_order, created_at, updated_at, completed_at, archived_at';

export function toCounter(r: CounterRow): Counter {
  return {
    id: r.id,
    title: r.title,
    mode: isCounterMode(r.mode) ? r.mode : 'tap',
    goal: isCounterGoal(r.goal) ? r.goal : 'total',
    target: r.target != null && r.target > 0 ? r.target : null,
    unit: r.unit ?? '',
    measure: r.checkoff === 1 ? 'check' : isCounterMeasure(r.measure) ? r.measure : 'count',
    timerStartedAt: r.timer_started_at ?? null,
    period: isCounterPeriod(r.period) ? r.period : 'daily',
    anchorDate: r.anchor_date,
    status: isCounterStatus(r.status) ? r.status : 'active',
    sortOrder: r.sort_order,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    completedAt: r.completed_at,
    archivedAt: r.archived_at,
  };
}

export type EntryRow = {
  id: string;
  counter_id: string;
  value: number;
  note: string | null;
  logged_at: number;
  local_date: string;
  timezone_offset_minutes: number;
  created_at: number;
};

export const ENTRY_COLUMNS =
  'id, counter_id, value, note, logged_at, local_date, timezone_offset_minutes, created_at';

export function toEntry(r: EntryRow): ProgressEntry {
  return {
    id: r.id,
    counterId: r.counter_id,
    value: r.value,
    note: r.note,
    loggedAt: r.logged_at,
    localDate: r.local_date,
    timezoneOffsetMinutes: r.timezone_offset_minutes,
    createdAt: r.created_at,
  };
}

export type RewardRow = {
  counter_id: string;
  kind: string;
  relative_path: string;
  original_name: string;
  bytes: number;
  duration_ms: number | null;
  clip_start_ms: number | null;
  clip_ms: number | null;
  added_at: number;
  updated_at: number;
};

export const REWARD_COLUMNS =
  'counter_id, kind, relative_path, original_name, bytes, duration_ms, clip_start_ms, clip_ms, added_at, updated_at';

export function toReward(r: RewardRow): CounterReward {
  return {
    counterId: r.counter_id,
    kind: r.kind === 'audio' ? 'audio' : 'video',
    relativePath: r.relative_path,
    originalName: r.original_name,
    bytes: r.bytes,
    durationMs: r.duration_ms,
    clip:
      r.kind === 'audio' && r.clip_start_ms != null && r.clip_ms != null
        ? { startMs: r.clip_start_ms, lengthMs: r.clip_ms }
        : null,
    addedAt: r.added_at,
    updatedAt: r.updated_at,
  };
}

export type ReminderRow = {
  counter_id: string;
  enabled: number;
  time_minutes: number;
  created_at: number;
  updated_at: number;
};

export function toReminder(r: ReminderRow): CounterReminder {
  return {
    counterId: r.counter_id,
    enabled: r.enabled === 1,
    timeMinutes: r.time_minutes,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

/**
 * SQL aggregate for a period's measure. Constant fragments only — never
 * built from user input.
 */
export function measureAggregate(goal: Counter['goal']): 'MAX' | 'SUM' {
  return goal === 'single' ? 'MAX' : 'SUM';
}

/** The domain measure from a counters row (`c` = counters alias); constant SQL. */
export const COUNTER_MEASURE_SQL = "CASE WHEN c.checkoff = 1 THEN 'check' ELSE c.measure END";

/** Stored columns for a domain measure: check Counters keep `measure = 'count'`. */
export function measureColumns(measure: Counter['measure']): { measure: string; checkoff: 0 | 1 } {
  return measure === 'check' ? { measure: 'count', checkoff: 1 } : { measure, checkoff: 0 };
}

/** Per-row measure for queries grouped across Counters (`c` = counters alias). */
export const MIXED_MEASURE = "CASE WHEN c.goal = 'single' THEN MAX(e.value) ELSE SUM(e.value) END";

export type TaskRow = {
  id: string;
  local_date: string;
  title: string;
  target: number;
  unit: string;
  counter_id: string | null;
  checkoff: number;
  sort_order: number;
  routine_id: string | null;
  end_date: string | null;
  created_at: number;
  updated_at: number;
};

export const TASK_COLUMNS =
  'id, local_date, title, target, unit, counter_id, checkoff, sort_order, routine_id, end_date, created_at, updated_at';

export function toTask(r: TaskRow): DayTask {
  return {
    id: r.id,
    localDate: r.local_date,
    title: r.title,
    target: r.target,
    unit: r.unit ?? '',
    counterId: r.counter_id,
    checkoff: r.checkoff === 1,
    sortOrder: r.sort_order,
    routineId: r.routine_id ?? null,
    endDate: r.end_date ?? null,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}
