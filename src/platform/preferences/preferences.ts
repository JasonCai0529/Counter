import Storage from 'expo-sqlite/kv-store';

import { logger } from '../logging/logger';

/**
 * Tiny app preferences (docs/05: expo-sqlite/kv-store). Never primary
 * Counter data.
 */
const ONBOARDING_KEY = 'onboarding.completed.v1';
const PERMISSION_EXPLAINED_KEY = 'notifications.explained.v1';
const rewardNudgeKey = (counterId: string) => `reward.nudged.v1.${counterId}`;

function readFlag(key: string): boolean {
  try {
    return Storage.getItemSync(key) === '1';
  } catch (error) {
    logger.warn('prefs.read_failed', { key }, error);
    return false;
  }
}

function writeFlag(key: string, value: boolean): void {
  try {
    Storage.setItemSync(key, value ? '1' : '0');
  } catch (error) {
    logger.warn('prefs.write_failed', { key }, error);
  }
}

export const preferences = {
  hasCompletedOnboarding: () => readFlag(ONBOARDING_KEY),
  setCompletedOnboarding: (v = true) => writeFlag(ONBOARDING_KEY, v),
  hasSeenNotificationExplainer: () => readFlag(PERMISSION_EXPLAINED_KEY),
  setSeenNotificationExplainer: () => writeFlag(PERMISSION_EXPLAINED_KEY, true),
  /** The post-celebration "add a reward clip" suggestion is offered once per Counter. */
  hasSeenRewardNudge: (counterId: string) => readFlag(rewardNudgeKey(counterId)),
  setSeenRewardNudge: (counterId: string) => writeFlag(rewardNudgeKey(counterId), true),
};
