import type { Counter } from '../../domain/counter/types';
import type { CalendarDate } from '../../domain/period/calendarDate';
import type { PeriodWindow } from '../../domain/period/periods';
import type { ProgressEntry } from '../../domain/progress/types';
import type { CounterReminder } from '../../domain/reminder/types';
import type { CounterReward } from '../../domain/reward/types';
import type { PeriodSummary } from '../../domain/statistics/periodSummaries';
import type { StatisticsReadModel } from '../../domain/statistics/statistics';
import type { DayPlanSummary, TaskProgress } from '../../domain/tasks/types';

export type RecentPeriod = {
  key: CalendarDate;
  window: PeriodWindow;
  total: number;
  isCurrent: boolean;
};

export type DashboardCounter = {
  counter: Counter;
  window: PeriodWindow;
  currentTotal: number;
  /** null for targetless Counters — never a fake 0%. */
  fraction: number | null;
  targetReached: boolean;
  todayTotal: number;
  /** Oldest first; ends with the current period. */
  recent: RecentPeriod[];
};

export type RecentActivityItem = {
  entryId: string;
  counterId: string;
  title: string;
  unit: string;
  mode: Counter['mode'];
  goal: Counter['goal'];
  measure: Counter['measure'];
  value: number;
  note: string | null;
  loggedAt: number;
  localDate: CalendarDate;
};

export type DashboardReadModel = {
  today: CalendarDate;
  counters: DashboardCounter[];
  summary: {
    activeCount: number;
    progressedToday: number;
    entriesToday: number;
    targetsReached: number;
    targetedCount: number;
  };
  /** The newest entry of an active Counter; the rest page on their own (D-059). */
  latestActivity: RecentActivityItem | null;
  pastCount: number;
};

export type CounterReadModel = {
  counter: Counter;
  today: CalendarDate;
  window: PeriodWindow;
  currentTotal: number;
  entryCount: number;
  recent: RecentPeriod[];
  reward: CounterReward | null;
  reminder: CounterReminder | null;
};

export type HistoryPage = {
  periods: PeriodSummary[];
  hasMore: boolean;
  nextOffset: number;
};

export type EntryCursor = { loggedAt: number; id: string };

export type EntriesPage = {
  entries: ProgressEntry[];
  nextCursor: EntryCursor | null;
};

export type ActivityPage = {
  items: RecentActivityItem[];
  nextCursor: EntryCursor | null;
};

export type PastCounter = {
  counter: Counter;
  lifetimeTotal: number;
  entryCount: number;
  lastActiveDate: CalendarDate | null;
};

export type { StatisticsReadModel };

export type TaskDayReadModel = {
  date: CalendarDate;
  tasks: TaskProgress[];
  summary: DayPlanSummary;
  /** The most recent earlier day with one-off tasks, offered to repeat (D-046). */
  previous: { date: CalendarDate; count: number } | null;
};

export type TaskHistoryDay = {
  date: CalendarDate;
  titles: string[];
  summary: DayPlanSummary;
};

/** A day ahead with what is planned on it so far (D-051). */
export type UpcomingDay = {
  date: CalendarDate;
  /** Its own tasks and several-day tasks that cover it, in list order. */
  titles: string[];
  /** Tasks that repeat every day and will be placed on it. */
  repeating: number;
};
