import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { useDb } from '../../services/DatabaseProvider';
import { clearExportedBackups } from '../backup/backupService';
import { logger } from '../logging/logger';
import {
  configureNotificationPresentation,
  reconcileRemindersSoon,
  routeForNotification,
} from '../notifications/notifications';

configureNotificationPresentation();

/**
 * App-wide lifecycle duties: reconcile reminders on launch and every return
 * to the foreground (date, zone or permission may have changed), and route
 * tapped reminders whether the app was terminated, backgrounded or open.
 */
export function AppLifecycle() {
  const db = useDb();
  const handledColdStart = useRef(false);

  useEffect(() => {
    // Exported backup files from a previous session are no longer in flight.
    clearExportedBackups();
    reconcileRemindersSoon(db.read, 'launch');
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') reconcileRemindersSoon(db.read, 'foreground');
    });
    return () => sub.remove();
  }, [db]);

  useEffect(() => {
    if (!handledColdStart.current) {
      handledColdStart.current = true;
      const route = routeForNotification(Notifications.getLastNotificationResponse());
      if (route) {
        Notifications.clearLastNotificationResponse();
        setTimeout(() => router.push(route as never), 0);
      }
    }
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const route = routeForNotification(response);
      logger.info('reminders.opened', { routed: route != null });
      if (route) router.push(route as never);
    });
    return () => sub.remove();
  }, []);

  return null;
}
