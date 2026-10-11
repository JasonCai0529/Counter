import * as Haptics from 'expo-haptics';

import { logger } from '../logging/logger';

/**
 * The small semantic haptic vocabulary (docs/04). Fire-and-forget: a haptic
 * failure must never delay or break the action it accompanies.
 */
const swallow = (event: string) => (error: unknown) =>
  logger.debug(`haptics.${event}_failed`, { error: String(error) });

export const haptics = {
  /** Add press. Medium impact is the prototype's tuned baseline. */
  progressPress(): void {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(swallow('press'));
  },
  selection(): void {
    Haptics.selectionAsync().catch(swallow('selection'));
  },
  targetReached(): void {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(swallow('target'));
  },
  destructiveConfirmation(): void {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
      swallow('destructive'),
    );
  },
};
