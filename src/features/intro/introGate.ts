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

/**
 * Whether the intro has begun to fade (or never ran), so what sits under it
 * can start its own entrance in view rather than behind the overlay.
 */
let revealed = false;
const revealListeners = new Set<() => void>();

export function markIntroRevealed(): void {
  if (revealed) return;
  revealed = true;
  revealListeners.forEach((l) => l());
}

function isRevealed(): boolean {
  return revealed;
}

function subscribeReveal(listener: () => void) {
  revealListeners.add(listener);
  return () => revealListeners.delete(listener);
}

export function useIntroRevealed(): boolean {
  return useSyncExternalStore(subscribeReveal, isRevealed, isRevealed);
}

/** Tests only. */
export function resetAppReadyForTests(): void {
  ready = false;
  revealed = false;
}
