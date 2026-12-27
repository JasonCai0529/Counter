import { useSyncExternalStore } from 'react';

/**
 * Whether the app underneath the intro is ready to be seen: the database has
 * opened (or failed, and its error screen is showing). The intro waits for
 * this before fading, so a slow open never shows a blank screen.
 */
let ready = false;
const listeners = new Set<() => void>();

export function markAppReady(): void {
  if (ready) return;
  ready = true;
  listeners.forEach((l) => l());
}

export function isAppReady(): boolean {
  return ready;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useAppReady(): boolean {
  return useSyncExternalStore(subscribe, isAppReady, isAppReady);
}

/** Tests only. */
export function resetAppReadyForTests(): void {
  ready = false;
}
