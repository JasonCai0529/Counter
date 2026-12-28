import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import type { AppDatabase } from '../data/database/writeQueue';
import {
  copyTaskList,
  createTask,
  deleteTask,
  deleteTaskEntry,
  recordTaskProgress,
  reorderTasks,
  type TaskDraftInput,
  type TaskScheduleOptions,
  updateTask,
} from '../data/repositories/taskRepository';
import type { CalendarDate } from '../domain/period/calendarDate';
import { useDb } from './DatabaseProvider';
import { invalidateTasks } from './useCounterServices';

/**
 * Task list mutations. Each resolves once every visible task read has
 * refetched, so a screen holding an optimistic offset can drop it without
 * the number stepping back. Lists are small; the re-read is cheap.
 */
export function makeTaskServices(db: AppDatabase, qc: QueryClient) {
  const settle = async <T>(p: Promise<T>) => {
    const v = await p;
    await invalidateTasks(qc);
    return v;
  };
  return {
    /** On `date`'s list; `options` set a run of several days or a daily repeat (D-051). */
    create: (date: CalendarDate, draft: TaskDraftInput, options: TaskScheduleOptions = {}) =>
      settle(createTask(db, date, draft, Date.now(), options)),
    update: (
      id: string,
      draft: TaskDraftInput,
      options: TaskScheduleOptions & { startDate?: CalendarDate } = {},
    ) => settle(updateTask(db, id, draft, Date.now(), options)),
    /** `stopRepeating`: a task that repeats every day also leaves later days (D-046). */
    remove: (id: string, stopRepeating = false) =>
      settle(deleteTask(db, id, Date.now(), { stopRepeating })),
    reorder: (date: CalendarDate, ids: readonly string[]) => settle(reorderTasks(db, date, ids)),
    record: (taskId: string, value: number) => settle(recordTaskProgress(db, { taskId, value })),
    deleteEntry: (entryId: string) => settle(deleteTaskEntry(db, entryId)),
    repeat: (from: CalendarDate, to: CalendarDate, taskIds?: readonly string[]) =>
      settle(copyTaskList(db, from, to, Date.now(), taskIds)),
  };
}

export type TaskServices = ReturnType<typeof makeTaskServices>;

export function useTaskServices(): TaskServices {
  const db = useDb();
  const qc = useQueryClient();
  return useMemo(() => makeTaskServices(db, qc), [db, qc]);
}
