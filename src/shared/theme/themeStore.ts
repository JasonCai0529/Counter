import { useSyncExternalStore } from 'react';

import type { ThemeId } from './palettes';
import { DEFAULT_THEME_ID, type Theme, themeById } from './theme';

/**
 * The theme in use. One store, read with useTheme(); choosing a theme swaps
 * the whole object, so every screen that reads it re-renders at once and
 * animation worklets pick up the new ramps with their next closure.
 */
let current: Theme = themeById(DEFAULT_THEME_ID);
const listeners = new Set<() => void>();

export function getTheme(): Theme {
  return current;
}

export function setTheme(id: ThemeId): void {
  if (current.id === id) return;
  current = themeById(id);
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, getTheme, getTheme);
}
