import Storage from 'expo-sqlite/kv-store';

import { DEFAULT_THEME_ID, isThemeId, type ThemeId } from '../../shared/theme';
import { logger } from '../logging/logger';

/**
 * Tiny app preferences (docs/05: expo-sqlite/kv-store). Never primary
 * Counter data.
 */
const ONBOARDING_KEY = 'onboarding.completed.v1';
const PERMISSION_EXPLAINED_KEY = 'notifications.explained.v1';
const THEME_KEY = 'appearance.theme.v1';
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

/** The chosen theme; an unknown or unreadable value falls back to the default. */
function readTheme(): ThemeId {
  try {
    const value = Storage.getItemSync(THEME_KEY);
    return isThemeId(value) ? value : DEFAULT_THEME_ID;
  } catch (error) {
    logger.warn('prefs.read_failed', { key: THEME_KEY }, error);
    return DEFAULT_THEME_ID;
  }
}

function writeTheme(id: ThemeId): void {
  try {
    Storage.setItemSync(THEME_KEY, id);
  } catch (error) {
    logger.warn('prefs.write_failed', { key: THEME_KEY }, error);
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
  /** The app's colour theme (D-053). */
  themeId: readTheme,
  setThemeId: writeTheme,
};
