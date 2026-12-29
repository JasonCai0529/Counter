/**
 * CEREMONY as an explicit typed sequence (docs/05):
 *   idle → entering → counting → targetMoment → page → tear → message → reward? → dismissing → idle
 *
 * The page (D-052): at the crossing the ring gives way to the period's
 * calendar page, which tears off to show a Done page underneath; the words
 * arrive as it falls.
 *
 * Timings are the prototype's tuned baseline (protected). This module is pure:
 * it computes *when* each step happens; the controller executes it.
 */
export type CeremonyPhase = 'idle' | 'entering' | 'counting' | 'targetMoment' | 'message' | 'reward' | 'dismissing';

export const DIM_MS = 220;
export const COUNT_MS = 2400;
/** The calendar page rises over the ring just after the burst (D-052). */
export const PAGE_AFTER_CROSS = 140;
/** Long enough to read the page before it goes. */
export const TEAR_AFTER_PAGE = 640;
export const TEAR_MS = 950;
/** The message lands as the torn page falls, not on a fixed clock. */
export const MESSAGE_AFTER_TEAR = 380;
/** Long enough for the whole word cascade. */
export const MESSAGE_FADE = 720;
/** How long the finished screen holds before it dismisses itself. */
export const DWELL = 2000;
/** Beat between the message finishing and an audio reward arriving. */
export const MEDIA_AFTER_MESSAGE = 900;
export const FLIP_AFTER_MOUNT = 180;
export const PLAY_AFTER_FLIP = 240;
export const LEAP_AFTER_FLIP = 340;
/** Backstop so a video whose end event never arrives still lets go. */
export const REEL_GRACE_MS = 1800;
export const VIDEO_FALLBACK_MS = 30_000;
/** The count-up always starts at zero: watching it climb is the point. */
export const COUNT_FROM = 0;

export type CeremonyStep =
  | { at: number; kind: 'targetMoment' }
  | { at: number; kind: 'page' }
  | { at: number; kind: 'tear' }
  | { at: number; kind: 'message' }
  | { at: number; kind: 'mountVideo' }
  | { at: number; kind: 'flip' }
  | { at: number; kind: 'playVideo' }
  | { at: number; kind: 'leap' }
  | { at: number; kind: 'showAudio' }
  | { at: number; kind: 'dismiss' };

export type CeremonyPlan = {
  reduceMotion: boolean;
  /** Frame (ms from start) at which the counting number passes the target. */
  crossAt: number;
  messageAt: number;
  steps: CeremonyStep[];
};

export type RewardForCeremony = { kind: 'audio' | 'video'; durationMs: number | null } | null;

/**
 * Invert the ease-out cubic so haptic, chime and burst land on the exact frame
 * the number passes the target — even when the add went well past it.
 */
export function crossingTime(after: number, target: number | null): number {
  const goal = target ?? after;
  const span = after - COUNT_FROM;
  const p = span > 0 ? Math.min(1, Math.max(0, (goal - COUNT_FROM) / span)) : 1;
  return DIM_MS + COUNT_MS * (1 - Math.cbrt(1 - p));
}

export function planCeremony(
  after: number,
  target: number | null,
  reward: RewardForCeremony,
  reduceMotion: boolean,
): CeremonyPlan {
  if (reduceMotion) {
    // Skip straight to the end state; meaning (haptic, sound, message) stays.
    // The Done page shows at once, without the tear.
    const steps: CeremonyStep[] = [
      { at: 0, kind: 'targetMoment' },
      { at: 0, kind: 'page' },
      { at: 0, kind: 'tear' },
      { at: 0, kind: 'message' },
    ];
    if (reward?.kind === 'audio') steps.push({ at: MESSAGE_FADE + MEDIA_AFTER_MESSAGE, kind: 'showAudio' });
    else if (reward?.kind === 'video') {
      // No flip or leap under Reduce Motion: the clip simply appears.
      steps.push({ at: MESSAGE_FADE, kind: 'mountVideo' }, { at: MESSAGE_FADE + 60, kind: 'playVideo' });
      steps.push({ at: MESSAGE_FADE + (reward.durationMs ?? VIDEO_FALLBACK_MS) + REEL_GRACE_MS, kind: 'dismiss' });
    } else steps.push({ at: DWELL + MESSAGE_FADE, kind: 'dismiss' });
    return { reduceMotion, crossAt: 0, messageAt: 0, steps };
  }

  const crossAt = crossingTime(after, target);
  const pageAt = crossAt + PAGE_AFTER_CROSS;
  const tearAt = pageAt + TEAR_AFTER_PAGE;
  const messageAt = tearAt + MESSAGE_AFTER_TEAR;
  const settled = Math.max(DIM_MS + COUNT_MS, messageAt + MESSAGE_FADE);
  const steps: CeremonyStep[] = [
    { at: crossAt, kind: 'targetMoment' },
    { at: pageAt, kind: 'page' },
    { at: tearAt, kind: 'tear' },
    { at: messageAt, kind: 'message' },
  ];
  if (reward?.kind === 'video') {
    const mountAt = messageAt + MESSAGE_FADE;
    steps.push(
      { at: mountAt, kind: 'mountVideo' },
      { at: mountAt + FLIP_AFTER_MOUNT, kind: 'flip' },
      { at: mountAt + FLIP_AFTER_MOUNT + PLAY_AFTER_FLIP, kind: 'playVideo' },
      { at: mountAt + FLIP_AFTER_MOUNT + LEAP_AFTER_FLIP, kind: 'leap' },
      { at: mountAt + (reward.durationMs ?? VIDEO_FALLBACK_MS) + REEL_GRACE_MS, kind: 'dismiss' },
    );
  } else if (reward?.kind === 'audio') {
    steps.push({ at: messageAt + MESSAGE_FADE + MEDIA_AFTER_MESSAGE, kind: 'showAudio' });
  } else {
    steps.push({ at: settled + DWELL, kind: 'dismiss' });
  }
  return { reduceMotion, crossAt, messageAt, steps };
}
