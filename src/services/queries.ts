import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { getCounterDetail } from '../data/queries/counterQueries';
import { getDashboard, getRecentActivity } from '../data/queries/dashboardQueries';
import { getEntriesPage, getPeriodHistory, getWindowTotal } from '../data/queries/historyQueries';
import { listPastCounters } from '../data/queries/pastQueries';
import { getStatistics } from '../data/queries/statisticsQueries';
import { getTaskDay, getTaskHistory, getUpcomingDays } from '../data/queries/taskQueries';
import { planRoutines, routinesDue } from '../data/repositories/taskRepository';
import type { EntryCursor } from '../data/queries/readModels';
import type { Counter } from '../domain/counter/types';
import type { PeriodWindow } from '../domain/period/periods';
import { useToday } from '../shared/hooks/useToday';
import { useDb } from './DatabaseProvider';
import { queryKeys } from './queryKeys';

export function useDashboard() {
  const db = useDb();
  const today = useToday();
  return useQuery({
    queryKey: queryKeys.dashboard(today),
    queryFn: () => getDashboard(db.read, today),
    // Midnight changes the key; keep the previous view until today's arrives.
    placeholderData: keepPreviousData,
  });
}

/** Every active Counter's entries, newest first, a page at a time (D-059). */
export function useRecentActivity() {
  const db = useDb();
  return useInfiniteQuery({
    queryKey: queryKeys.recentActivity,
    initialPageParam: null as EntryCursor | null,
    queryFn: ({ pageParam }) => getRecentActivity(db.read, pageParam),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    // Years of entries aren't kept in memory once their screen closes.
    gcTime: 0,
  });
}

export function useCounterDetail(id: string | undefined) {
  const db = useDb();
  const today = useToday();
  return useQuery({
    queryKey: queryKeys.counter(id ?? '-', today),
    queryFn: () => getCounterDetail(db.read, id!, today),
    enabled: !!id,
    // A day rollover must not unmount the Counter screen (and its pending
    // interaction state) behind a loading view.
    placeholderData: (previous) => (previous && previous.counter.id === id ? previous : undefined),
  });
}

export function usePeriodHistory(counter: Counter | undefined) {
  const db = useDb();
  const today = useToday();
  return useInfiniteQuery({
    queryKey: queryKeys.history(counter?.id ?? '-', today),
    enabled: !!counter,
    initialPageParam: 0,
    queryFn: ({ pageParam }) => getPeriodHistory(db.read, counter!, today, pageParam),
    getNextPageParam: (last) => (last.hasMore ? last.nextOffset : undefined),
  });
}

export function useEntries(counterId: string | undefined, window: PeriodWindow | null) {
  const db = useDb();
  return useInfiniteQuery({
    queryKey: queryKeys.entries(counterId ?? '-', window ? `${window.start}:${window.end}` : 'all'),
    enabled: !!counterId,
    initialPageParam: null as EntryCursor | null,
    queryFn: ({ pageParam }) => getEntriesPage(db.read, counterId!, { window, cursor: pageParam }),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

export function useWindowTotal(
  counterId: string | undefined,
  window: PeriodWindow | null,
  goal: Counter['goal'] = 'total',
) {
  const db = useDb();
  return useQuery({
    queryKey: [
      ...queryKeys.entries(counterId ?? '-', window ? `${window.start}:${window.end}` : 'all'),
      'total',
      goal,
    ],
    enabled: !!counterId && !!window,
    queryFn: () => getWindowTotal(db.read, counterId!, window!, goal),
  });
}

export function useStatistics(counter: Counter | undefined) {
  const db = useDb();
  const today = useToday();
  return useQuery({
    queryKey: queryKeys.statistics(counter?.id ?? '-', today),
    enabled: !!counter,
    queryFn: () => getStatistics(db.read, counter!, today),
  });
}

export function usePastCounters() {
  const db = useDb();
  return useQuery({ queryKey: queryKeys.past, queryFn: () => listPastCounters(db.read) });
}

/** A day's task list; today's by default. */
export function useTaskDay(date?: string) {
  const db = useDb();
  const today = useToday();
  const day = date ?? today;
  return useQuery({
    queryKey: queryKeys.tasks(day),
    queryFn: async () => {
      // Today's list starts with the tasks that repeat every day (D-046),
      // placed once, on first read. Earlier days are a record: never touched.
      // Later days preview them instead, until the day arrives (D-051).
      if (day === today && (await routinesDue(db.read, day))) await planRoutines(db, day);
      return getTaskDay(db.read, day, today);
    },
    placeholderData: date ? undefined : keepPreviousData,
  });
}

/** Tomorrow and the later days with something planned (D-051). */
export function useUpcomingTasks() {
  const db = useDb();
  const today = useToday();
  return useQuery({
    queryKey: queryKeys.upcomingTasks(today),
    queryFn: () => getUpcomingDays(db.read, today),
  });
}

export function useTaskHistory() {
  const db = useDb();
  const today = useToday();
  return useQuery({
    queryKey: queryKeys.taskHistory(today),
    queryFn: () => getTaskHistory(db.read, today),
  });
}
