import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import type { AppDatabase } from '../data/database/writeQueue';
import {
  createCounter,
  deleteAllCounterData,
  deleteCounter,
  reorderActiveCounters,
  setCounterStatus,
  updateCounter,
} from '../data/repositories/counterRepository';
import {
  clearCheck,
  deleteEntries,
  deleteEntry,
  type EntryEdit,
  type PastInput,
  recordPastProgress,
  recordProgress,
  type RecordInput,
  updateEntry,
} from '../data/repositories/progressRepository';
import { saveReminder } from '../data/repositories/reminderRepository';
import {
  discardTimer,
  startTimer,
  stopTimer,
  undoTimerStop,
} from '../data/repositories/timerRepository';
import type { CounterDraft, CounterStatus } from '../domain/counter/types';
import { setRewardClip } from '../data/repositories/rewardRepository';
import type { AudioClip } from '../domain/reward/types';
import {
  deleteAllRewardFiles,
  deleteCounterRewardFiles,
  discardStagedSound,
  installStagedSound,
  pickAudioReward,
  pickVideoReward,
  removeCounterReward,
} from '../platform/media/rewardFiles';
import {
  getPermissionState,
  reconcileReminders,
  reconcileRemindersSoon,
  requestPermission,
} from '../platform/notifications/notifications';
import { syncLiveTimersSoon } from '../platform/liveActivity/liveTimers';
import { useDb } from './DatabaseProvider';
import { queryKeys } from './queryKeys';

/**
 * Invalidate everything derived from one Counter. `refetchType: 'none'` marks
 * caches stale without refetching screens that are not visible, so the Add
 * path never triggers a broad refetch cascade (docs/07 performance rules).
 */
export function invalidateCounter(
  qc: QueryClient,
  counterId: string,
  opts: { refetchActive?: boolean } = {},
) {
  const refetchType = opts.refetchActive === false ? 'none' : 'active';
  for (const key of [
    queryKeys.dashboardAll,
    queryKeys.counterAll(counterId),
    queryKeys.historyAll(counterId),
    queryKeys.entriesAll(counterId),
    queryKeys.statisticsAll(counterId),
    queryKeys.past,
    // A linked task reads this Counter's entries.
    queryKeys.tasksAll,
    queryKeys.taskHistoryAll,
  ]) {
    void qc.invalidateQueries({ queryKey: key, refetchType });
  }
}

/** invalidateCounter that resolves when the screens on show have re-read. */
export function refreshCounter(qc: QueryClient, counterId: string): Promise<unknown> {
  return Promise.all(
    [
      queryKeys.dashboardAll,
      queryKeys.counterAll(counterId),
      queryKeys.historyAll(counterId),
      queryKeys.entriesAll(counterId),
      queryKeys.statisticsAll(counterId),
      queryKeys.past,
      queryKeys.tasksAll,
      queryKeys.taskHistoryAll,
    ].map((queryKey) => qc.invalidateQueries({ queryKey, refetchType: 'active' })),
  );
}

/**
 * Re-read the Dashboard once every write queued so far has committed, so a
 * refetch can never read the database before the last tap lands.
 */
export function refreshAfterWrites(
  db: AppDatabase,
  qc: QueryClient,
  counterId?: string,
): Promise<void> {
  return db.queue.drain().then(() => {
    if (counterId) invalidateCounter(qc, counterId);
    else {
      void qc.invalidateQueries({ queryKey: queryKeys.dashboardAll, refetchType: 'active' });
      void qc.invalidateQueries({ queryKey: queryKeys.tasksAll, refetchType: 'active' });
    }
  });
}

export function invalidateTasks(qc: QueryClient): Promise<unknown> {
  return Promise.all([
    qc.invalidateQueries({ queryKey: queryKeys.tasksAll }),
    qc.invalidateQueries({ queryKey: queryKeys.taskHistoryAll }),
  ]);
}

export function invalidateEverything(qc: QueryClient) {
  return qc.invalidateQueries({ queryKey: queryKeys.all });
}

export type ReminderChange =
  | { status: 'saved'; permission: 'granted' }
  | { status: 'saved-without-permission'; permission: 'denied' | 'undetermined' };

export function makeCounterServices(db: AppDatabase, qc: QueryClient) {
  return {
    async createCounter(draft: CounterDraft) {
      const counter = await createCounter(db, draft);
      void qc.invalidateQueries({ queryKey: queryKeys.dashboardAll });
      return counter;
    },
    async updateCounter(id: string, draft: CounterDraft) {
      const counter = await updateCounter(db, id, draft);
      invalidateCounter(qc, id);
      reconcileRemindersSoon(db.read, 'counter-updated');
      // A renamed running timer shows its new name.
      syncLiveTimersSoon(db.read, 'counter-updated');
      return counter;
    },
    /** Hot path: no invalidation here. The Counter controller settles caches. */
    recordProgress(input: RecordInput) {
      return recordProgress(db, input);
    },
    deleteEntryRaw(entryId: string) {
      return deleteEntry(db, entryId);
    },
    /** An earlier period: resolves once the strip, History and tasks have re-read. */
    async recordPast(input: PastInput) {
      const outcome = await recordPastProgress(db, input);
      await refreshCounter(qc, input.counterId);
      reconcileRemindersSoon(db.read, 'progress');
      return outcome;
    },
    /** A check Counter's current period, back to not done (D-041). */
    async clearCheck(counterId: string) {
      await clearCheck(db, counterId);
      await refreshCounter(qc, counterId);
      reconcileRemindersSoon(db.read, 'entry-deleted');
    },
    async undoPast(counterId: string, entryIds: string[]) {
      await deleteEntries(db, entryIds);
      await refreshCounter(qc, counterId);
      reconcileRemindersSoon(db.read, 'entry-deleted');
    },
    /** A correction in History: resolves once the screens on show have re-read. */
    async updateEntry(edit: EntryEdit) {
      const outcome = await updateEntry(db, edit);
      await refreshCounter(qc, outcome.counterId);
      reconcileRemindersSoon(db.read, 'entry-edited');
      return outcome;
    },
    async deleteEntry(entryId: string) {
      const outcome = await deleteEntry(db, entryId);
      if (outcome) {
        invalidateCounter(qc, outcome.counterId);
        reconcileRemindersSoon(db.read, 'entry-deleted');
      }
      return outcome;
    },
    /** A timer starts (D-039): screens learn it's running; reminders hold off today. */
    async startTimer(counterId: string) {
      const out = await startTimer(db, counterId);
      invalidateCounter(qc, counterId);
      reconcileRemindersSoon(db.read, 'timer-started');
      syncLiveTimersSoon(db.read, 'timer-started');
      return out;
    },
    /**
     * Hot path, like recordProgress: the Counter controller settles caches.
     * Null when the session was too short to keep.
     */
    stopTimer(counterId: string) {
      const out = stopTimer(db, counterId);
      // Stopped (or not): the Lock Screen clock follows the database either way.
      void out.then(
        () => syncLiveTimersSoon(db.read, 'timer-stopped'),
        () => syncLiveTimersSoon(db.read, 'timer-stop-failed'),
      );
      return out;
    },
    async discardTimer(counterId: string) {
      const out = await discardTimer(db, counterId);
      invalidateCounter(qc, counterId);
      reconcileRemindersSoon(db.read, 'timer-discarded');
      syncLiveTimersSoon(db.read, 'timer-discarded');
      return out;
    },
    /** Raw, for the controller's Undo: it settles totals itself. */
    undoTimerStopRaw(stop: { counterId: string; entryIds: string[]; startedAt: number }) {
      const out = undoTimerStop(db, stop);
      // Undo of a Stop resumes the session: its clock comes back.
      void out.then(
        () => syncLiveTimersSoon(db.read, 'timer-resumed'),
        () => undefined,
      );
      return out;
    },
    async setStatus(id: string, status: CounterStatus) {
      const counter = await setCounterStatus(db, id, status);
      invalidateCounter(qc, id);
      reconcileRemindersSoon(db.read, `status-${status}`);
      syncLiveTimersSoon(db.read, `status-${status}`);
      return counter;
    },
    async reorder(ids: readonly string[]) {
      await reorderActiveCounters(db, ids);
      void qc.invalidateQueries({ queryKey: queryKeys.dashboardAll });
    },
    async deleteCounter(id: string) {
      await deleteCounter(db, id);
      void invalidateTasks(qc);
      deleteCounterRewardFiles(id);
      qc.removeQueries({ queryKey: queryKeys.counterAll(id) });
      invalidateCounter(qc, id);
      reconcileRemindersSoon(db.read, 'counter-deleted');
      syncLiveTimersSoon(db.read, 'counter-deleted');
    },
    async deleteAllData() {
      await deleteAllCounterData(db);
      deleteAllRewardFiles();
      await invalidateEverything(qc);
      await reconcileReminders(db.read, 'delete-all').catch(() => undefined);
      syncLiveTimersSoon(db.read, 'delete-all');
    },
    async pickReward(counterId: string, kind: 'audio' | 'video') {
      const result =
        kind === 'video'
          ? await pickVideoReward(db, counterId)
          : await pickAudioReward(db, counterId);
      if (result.status === 'saved') invalidateCounter(qc, counterId);
      return result;
    },
    /** Saves a picked sound (D-057) with the part that plays; null plays it whole. */
    async saveTrimmedSound(counterId: string, stagedId: string, clip: AudioClip | null) {
      const result = await installStagedSound(db, counterId, stagedId, clip);
      if (result.status === 'saved') invalidateCounter(qc, counterId);
      return result;
    },
    discardStagedSound,
    /** Changes the part of the current sound reward that plays. */
    async setRewardClip(counterId: string, clip: AudioClip | null) {
      await setRewardClip(db, counterId, clip);
      invalidateCounter(qc, counterId);
    },
    async removeReward(counterId: string) {
      await removeCounterReward(db, counterId);
      invalidateCounter(qc, counterId);
    },
    /**
     * Enabling the first reminder is the only moment notification permission
     * is requested (docs/08). The preference is saved either way, so turning
     * on permission later in iOS Settings starts reminders without a re-setup.
     */
    async configureReminder(
      counterId: string,
      config: { enabled: boolean; timeMinutes: number },
    ): Promise<ReminderChange> {
      let permission = await getPermissionState();
      if (config.enabled && permission === 'undetermined') permission = await requestPermission();
      await saveReminder(db, counterId, config);
      invalidateCounter(qc, counterId);
      await reconcileReminders(db.read, 'reminder-changed').catch(() => undefined);
      return permission === 'granted'
        ? { status: 'saved', permission }
        : { status: 'saved-without-permission', permission };
    },
  };
}

export type CounterServices = ReturnType<typeof makeCounterServices>;

export function useCounterServices(): CounterServices {
  const db = useDb();
  const qc = useQueryClient();
  return useMemo(() => makeCounterServices(db, qc), [db, qc]);
}
