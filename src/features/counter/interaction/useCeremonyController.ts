import type LottieView from 'lottie-react-native';
import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import type { View } from 'react-native';
import {
  Easing,
  type SharedValue,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { applyAudioMode, holdSounds } from '../../../platform/audio/sounds';
import { haptics } from '../../../platform/haptics/haptics';
import { logger } from '../../../platform/logging/logger';
import {
  COUNT_FROM,
  COUNT_MS,
  type CeremonyPhase,
  DIM_MS,
  MESSAGE_FADE,
  planCeremony,
  TEAR_MS,
} from './ceremonyTimeline';

const FLIP_SPRING = { damping: 18, stiffness: 78, mass: 1.1 };
const LEAP_SPRING = { damping: 19, stiffness: 86, mass: 1 };
const RETURN_AFTER_LEAP = 260;
/** Settles with only a hint of overshoot, so the page lands rather than wobbles. */
const PAGE_SPRING = { damping: 20, stiffness: 170, mass: 0.9 };
/** While the clip plays the scrim lifts to half, so the Counter (and its full ring) shows around it. */

export type CeremonyReward = {
  kind: 'audio' | 'video';
  uri: string;
  name: string;
  durationMs: number | null;
  /** The part of a sound that plays (D-057); a video plays from 0 to its end. */
  startMs: number;
  endMs: number | null;
};

type Args = {
  displayed: SharedValue<number>;
  ringValue: SharedValue<number>;
  ringTarget: SharedValue<number>;
  ringVel: SharedValue<number>;
  ringFollow: SharedValue<number>;
  /** The authoritative mirror, read at dismiss time. */
  totalNow: () => number;
  target: () => number | null;
  reward: () => CeremonyReward | null;
  reduceMotion: () => boolean;
  playCeremony: () => void;
  pickMessage: () => string;
  screenHeight: number;
  lottieRef: RefObject<LottieView | null>;
  flipperRef: RefObject<View | null>;
  onStart?: () => void;
  onFinished?: () => void;
};

/**
 * Executes the typed CEREMONY plan. Every timer lives in one list that
 * `dismiss` clears first, so nothing can re-activate after dismissal.
 */
export function useCeremonyController(a: Args) {
  const phaseRef = useRef<CeremonyPhase>('idle');
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [active, setActive] = useState(false);
  const [message, setMessage] = useState('');
  const [reward, setReward] = useState<CeremonyReward | null>(null);
  const [reelPlaying, setReelPlaying] = useState(false);

  const dim = useSharedValue(0);
  /** Shades the ring card itself while the clip plays, so nothing behind it stays bright. */
  const veil = useSharedValue(0);
  const cardScale = useSharedValue(1);
  const messageOpacity = useSharedValue(0);
  const cardFlip = useSharedValue(0);
  const leap = useSharedValue(0);
  const leapDy = useSharedValue(0);
  /** The period's calendar page over the ring (0 → 1), and its tear (0 → 1) (D-052). */
  const pageIn = useSharedValue(0);
  const tearOff = useSharedValue(0);

  const argsRef = useRef(a);
  argsRef.current = a;

  const clearTimers = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  // A tap during a video would start an expo-audio player whose stop hands
  // the session back and pauses the video: hold UI sounds for its lifetime.
  useEffect(() => {
    holdSounds(reward?.kind === 'video');
    return () => holdSounds(false);
  }, [reward]);

  const measureLeap = useCallback(() => {
    const { flipperRef, screenHeight } = argsRef.current;
    flipperRef.current?.measureInWindow((_x, y, _w, h) => {
      leapDy.value = screenHeight / 2 - (y + h / 2);
    });
  }, [leapDy]);

  const dismiss = useCallback(() => {
    if (phaseRef.current === 'idle' || phaseRef.current === 'dismissing') return;
    logger.info('ceremony.dismiss', { from: phaseRef.current });
    const s = argsRef.current;
    phaseRef.current = 'dismissing';
    // A clip just had the session in .playback; put it back on every exit.
    applyAudioMode();
    setReelPlaying(false);
    setReward(null);
    clearTimers();
    const total = s.totalNow();
    s.displayed.value = total;
    // Hand the arc back to the chase, already in place.
    s.ringTarget.value = total;
    s.ringVel.value = 0;
    s.ringFollow.value = 1;
    // Back to its face before the scrim lifts, so the gauge is whole again.
    leap.value = withTiming(0, { duration: 260 });
    cardFlip.value = withDelay(120, withTiming(0, { duration: 340 }));
    dim.value = withTiming(0, { duration: 260 });
    veil.value = withTiming(0, { duration: 260 });
    cardScale.value = withSpring(1, { damping: 16, stiffness: 220 });
    messageOpacity.value = withTiming(0, { duration: 200 });
    pageIn.value = withTiming(0, { duration: 240 });
    timers.current.push(
      setTimeout(() => {
        tearOff.value = 0;
        s.lottieRef.current?.reset();
        phaseRef.current = 'idle';
        setActive(false);
        s.onFinished?.();
      }, 280),
    );
  }, [cardFlip, cardScale, clearTimers, dim, leap, messageOpacity, pageIn, tearOff, veil]);

  const run = useCallback(
    (after: number) => {
      const s = argsRef.current;
      clearTimers();
      // Safe here: no clip is playing yet.
      applyAudioMode();
      const clip = s.reward();
      const reduce = s.reduceMotion();
      const plan = planCeremony(after, s.target(), clip ? { kind: clip.kind, durationMs: clip.durationMs } : null, reduce);
      logger.info('ceremony.start', { reward: clip?.kind ?? 'none', reduceMotion: reduce });
      phaseRef.current = 'entering';
      s.onStart?.();
      setMessage(s.pickMessage());
      setActive(true);
      pageIn.value = 0;
      tearOff.value = 0;

      if (reduce) {
        s.displayed.value = after;
        s.ringValue.value = after;
        s.ringTarget.value = after;
        dim.value = 1;
        cardScale.value = 1.04;
        messageOpacity.value = 1;
      } else {
        dim.value = withTiming(1, { duration: DIM_MS, easing: Easing.out(Easing.quad) });
        cardScale.value = withDelay(60, withSpring(1.06, { damping: 14, stiffness: 160 }));
        // Count-up from zero; the ring rides the same curve while the chase stands down.
        const countUp = () => withDelay(DIM_MS, withTiming(after, { duration: COUNT_MS, easing: Easing.out(Easing.cubic) }));
        s.ringFollow.value = 0;
        s.ringVel.value = 0;
        s.displayed.value = COUNT_FROM;
        s.displayed.value = countUp();
        s.ringValue.value = COUNT_FROM;
        s.ringValue.value = countUp();
        timers.current.push(setTimeout(() => (phaseRef.current = 'counting'), DIM_MS));
      }

      // The page and its tear are timed on the UI thread from here, so a busy
      // JS thread at the crossing (the write settling, the screen
      // re-rendering) can't start them late or unevenly. Their steps below
      // only add the haptic, or set the end state under Reduce Motion.
      if (!reduce) {
        for (const step of plan.steps) {
          if (step.kind === 'page') pageIn.value = withDelay(step.at, withSpring(1, PAGE_SPRING));
          if (step.kind === 'tear') {
            // Linear: CeremonyPage shapes the peel and the drop itself.
            tearOff.value = withDelay(step.at, withTiming(1, { duration: TEAR_MS, easing: Easing.linear }));
          }
        }
      }

      for (const step of plan.steps) {
        const fire = () => {
          switch (step.kind) {
            case 'targetMoment':
              phaseRef.current = 'targetMoment';
              haptics.targetReached();
              // Skipped before a video: expo-audio releasing the session a
              // second later would pause the clip. The clip has its own sound.
              if (clip?.kind !== 'video') s.playCeremony();
              if (!reduce) {
                s.lottieRef.current?.reset();
                s.lottieRef.current?.play();
              }
              break;
            case 'page':
              if (reduce) pageIn.value = 1;
              break;
            case 'tear':
              if (reduce) tearOff.value = 1;
              else haptics.selection();
              break;
            case 'message':
              phaseRef.current = 'message';
              if (!reduce) messageOpacity.value = withTiming(1, { duration: MESSAGE_FADE });
              break;
            case 'mountVideo':
              phaseRef.current = 'reward';
              if (clip) setReward(clip);
              messageOpacity.value = withTiming(0, { duration: 260 });
              // The ring comes back before the card flips, so the clip leaves a whole gauge behind.
              pageIn.value = reduce ? 0 : withTiming(0, { duration: 160 });
              if (reduce) {
                leap.value = 1;
                veil.value = 1;
                measureLeap();
              }
              break;
            case 'flip':
              measureLeap();
              cardFlip.value = withSpring(1, FLIP_SPRING);
              break;
            case 'playVideo':
              setReelPlaying(true);
              break;
            case 'leap':
              leap.value = withSpring(1, LEAP_SPRING);
              // With the clip lifted clear, the card turns back to its face:
              // the full ring stays behind the video instead of a dark back,
              // shaded like the rest of the screen so only the clip is bright.
              cardFlip.value = withDelay(RETURN_AFTER_LEAP, withSpring(0, FLIP_SPRING));
              veil.value = withDelay(RETURN_AFTER_LEAP, withTiming(1, { duration: 520 }));
              break;
            case 'showAudio':
              phaseRef.current = 'reward';
              if (clip) setReward(clip);
              break;
            case 'dismiss':
              dismiss();
              break;
          }
        };
        if (step.at <= 0) fire();
        else timers.current.push(setTimeout(fire, step.at));
      }
    },
    [cardFlip, cardScale, clearTimers, dim, dismiss, leap, measureLeap, messageOpacity, pageIn, tearOff, veil],
  );

  const isRunning = useCallback(() => phaseRef.current !== 'idle', []);

  return {
    run,
    dismiss,
    isRunning,
    phaseRef,
    active,
    message,
    reward,
    reelPlaying,
    values: { dim, veil, cardScale, messageOpacity, cardFlip, leap, leapDy, pageIn, tearOff },
  };
}
