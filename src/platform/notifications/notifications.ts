import * as Notifications from 'expo-notifications';

import type { SqlExecutor } from '../../data/database/types';
import { listReminderCandidates } from '../../data/repositories/reminderRepository';
import { planReminders, type PlannedReminder } from '../../domain/reminder/planner';
import { REMINDER_ID_PREFIX } from '../../domain/reminder/types';
import { AppError } from '../../shared/errors/AppError';
import { logger } from '../logging/logger';

export type PermissionState = 'granted' | 'denied' | 'undetermined';

/** Show reminders even while Counter is open; they are rare and specific. */
export function configureNotificationPresentation(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function getPermissionState(): Promise<PermissionState> {
  const p = await Notifications.getPermissionsAsync();
  if (p.granted || p.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL)
    return 'granted';
  return p.canAskAgain ? 'undetermined' : 'denied';
}

/**
 * Asked only when the user turns on their first reminder (docs/08). Alert and
 * sound only: Counter has no badge feature, so it does not ask for one.
 */
export async function requestPermission(): Promise<PermissionState> {
  const current = await getPermissionState();
  if (current !== 'undetermined') return current;
  const res = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  });
  return res.granted ? 'granted' : 'denied';
}

export type ReminderData = { kind: 'counter-reminder'; counterIds: string[] };

async function schedule(plan: readonly PlannedReminder[]): Promise<void> {
  const existing = await Notifications.getAllScheduledNotificationsAsync();
  for (const req of existing) {
    if (req.identifier.startsWith(REMINDER_ID_PREFIX)) {
      await Notifications.cancelScheduledNotificationAsync(req.identifier);
    }
  }
  for (const p of plan) {
    const data: ReminderData = { kind: 'counter-reminder', counterIds: p.counterIds };
    await Notifications.scheduleNotificationAsync({
      identifier: p.identifier,
      content: { title: p.title, body: p.body, sound: true, data },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(p.fireAtMs),
      },
    });
  }
}

let running: Promise<void> | null = null;
let again = false;

/**
 * Rebuilds Counter's pending one-off reminder requests from the database
 * (D-028: rolling 7-day horizon, no repeating triggers). Notification request
 * IDs are platform state, never domain truth. Calls made while one is running
 * coalesce into a single follow-up run.
 */
export function reconcileReminders(read: SqlExecutor, reason: string): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    do {
      again = false;
      try {
        const permission = await getPermissionState();
        const plan =
          permission === 'granted'
            ? planReminders(await listReminderCandidates(read), Date.now())
            : [];
        await schedule(plan);
        logger.info('reminders.reconciled', { reason, scheduled: plan.length, permission });
      } catch (error) {
        logger.error('reminders.reconcile_failed', { reason }, error);
        if (!again) throw new AppError('notification_schedule_failed', { cause: error });
      }
    } while (again);
  })().finally(() => {
    running = null;
  });
  return running;
}

/** Fire-and-forget variant for background triggers; failures are logged. */
export function reconcileRemindersSoon(read: SqlExecutor, reason: string): void {
  reconcileReminders(read, reason).catch(() => undefined);
}

/** Route for a tapped reminder: the Counter when it names one, else the Dashboard. */
export function routeForNotification(
  response: Notifications.NotificationResponse | null,
): string | null {
  const data = response?.notification.request.content.data as Partial<ReminderData> | undefined;
  if (data?.kind !== 'counter-reminder' || !Array.isArray(data.counterIds)) return null;
  return data.counterIds.length === 1 ? `/counter/${data.counterIds[0]}` : '/';
}
