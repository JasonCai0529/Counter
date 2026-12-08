import { LiveTimerNative, type RunningTimer } from '../../../modules/live-timer';
import { runningTimers } from '../../data/repositories/timerRepository';
import type { SqlExecutor } from '../../data/database/types';
import { logger } from '../logging/logger';

type Native = {
  sync(timers: RunningTimer[]): Promise<number>;
};

/**
 * The Lock Screen / Dynamic Island clock for running timers (D-044). The
 * database is the truth: every sync reads the running timers and makes the
 * Live Activities match them, so a missed call is corrected by the next one
 * (launch and every return to the foreground sync too).
 *
 * Syncs never overlap: one that arrives mid-sync waits and runs once after
 * it, so two quick changes can't both start an activity for the same timer.
 */
export function createLiveTimerSync(native: Native | null) {
  let running: Promise<void> | null = null;
  let again = false;
  let lastReason = '';

  const once = async (read: SqlExecutor) => {
    const timers = await runningTimers(read);
    await native!.sync(timers);
  };

  async function loop(read: SqlExecutor) {
    do {
      again = false;
      try {
        await once(read);
      } catch (error) {
        // A missing clock never loses data; the next sync tries again.
        logger.error('live_timer.sync_failed', { reason: lastReason }, error);
      }
    } while (again);
  }

  return function sync(read: SqlExecutor, reason: string): Promise<void> {
    if (!native) return Promise.resolve();
    lastReason = reason;
    if (running) {
      again = true;
      return running;
    }
    running = loop(read).finally(() => {
      running = null;
    });
    return running;
  };
}

export const syncLiveTimers = createLiveTimerSync(LiveTimerNative);

/** Fire-and-forget, like reconcileRemindersSoon. */
export function syncLiveTimersSoon(read: SqlExecutor, reason: string): void {
  void syncLiveTimers(read, reason);
}
