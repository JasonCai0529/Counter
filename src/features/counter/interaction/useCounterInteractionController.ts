import { useCallback, useEffect, useRef } from 'react';
import {
  Easing,
  useDerivedValue,
  useFrameCallback,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import type { Counter } from '../../../domain/counter/types';
import type { CalendarDate } from '../../../domain/period/calendarDate';
import { localDateOf } from '../../../domain/period/calendarDate';
import { dateInWindow, type PeriodWindow } from '../../../domain/period/periods';
import type { RecordOutcome } from '../../../domain/progress/types';
import type { Sounds } from '../../../platform/audio/sounds';
import { haptics } from '../../../platform/haptics/haptics';
import { logger } from '../../../platform/logging/logger';
import { toAppError } from '../../../shared/errors/AppError';
import { InteractionLedger } from './interactionLedger';

// Press feel: shallow travel on a short ease-OUT ramp, held while down.
const PRESS_IN_MS = 60;
const RELEASE_SPRING = { damping: 16, stiffness: 340, mass: 0.65 };
/**
 * The arc is not animated per tap. It is integrated toward the true count on
 * every frame, so a run of taps carries its momentum (protected).
 */
const RING_OMEGA = 15;
const RING_ZETA = 0.85;
const RING_K = RING_OMEGA * RING_OMEGA;
const RING_C = 2 * RING_ZETA * RING_OMEGA;
const RING_REST = 0.0005;
/** A tap kicks the pulse oscillator with velocity, capped against wind-up. */
const PULSE_OMEGA = 38;
const PULSE_ZETA = 0.55;
const PULSE_K = PULSE_OMEGA * PULSE_OMEGA;
const PULSE_C = 2 * PULSE_ZETA * PULSE_OMEGA;
const PULSE_KICK = 3;
const PULSE_KICK_MAX = PULSE_KICK * 2.2;
const PULSE_MAX = 0.085;
const PULSE_MIN = -0.015;
/** Clamp: a stall or a return from background must not fling the arc. */
const MAX_FRAME_MS = 48;
const BURST_MS = 720;

export type AddOptions = { note?: string | null; loggedAt?: number };

export type ProgressPort = {
  record: (input: { counterId: string; value: number; note?: string | null; loggedAt?: number }) => Promise<RecordOutcome>;
  deleteEntry: (entryId: string) => Promise<unknown>;
  readCurrentTotal: () => Promise<number>;
};

export type LastAdd = { value: number; inCurrent: boolean; outcome: Promise<RecordOutcome | null> };

type Args = {
  counter: Counter;
  window: PeriodWindow;
  sounds: Sounds;
  port: ProgressPort;
  reduceMotion: () => boolean;
  /** Supplied by the ceremony controller (created after this hook). */
  ceremony: { current: { run: (after: number) => void; isRunning: () => boolean } | null };
  onWriteFailed: (message: string) => void;
  /** Writes drained and the mirror is truthful again. */
  onSettled: (total: number) => void;
  onAdded: (add: LastAdd) => void;
};

/**
 * Rapid-interaction bookkeeping (docs/05): optimistic total → MICRO → serialized
 * DB transaction → authoritative result → safe reconciliation. Persistence
 * controls truth; the ledger controls presentation timing. Nothing here waits
 * for SQLite before the press is felt, seen and heard.
 */
export function useCounterInteractionController(a: Args) {
  const argsRef = useRef(a);
  argsRef.current = a;
  const ledger = useRef(new InteractionLedger(a.counter.goal)).current;
  // Goal can only change while the Counter is empty (D-014), so this is safe.
  ledger.goal = a.counter.goal;
  /** A crossing has been predicted and its write hasn't resolved yet. */
  const ceremonyPending = useRef(false);
  const loaded = useRef(false);

  const displayed = useSharedValue(0);
  const burst = useSharedValue(0);
  const buttonPress = useSharedValue(0);
  const ringValue = useSharedValue(0);
  const ringTarget = useSharedValue(0);
  const ringVel = useSharedValue(0);
  const ringFollow = useSharedValue(1);
  const pulsePos = useSharedValue(0);
  const pulseVel = useSharedValue(0);
  const ringPulse = useSharedValue(1);
  const targetSv = useSharedValue(a.counter.target ?? 0);

  useEffect(() => {
    targetSv.value = a.counter.target ?? 0;
  }, [a.counter.target, targetSv]);

  const ringProgress = useDerivedValue(() => {
    const t = targetSv.value;
    if (t <= 0) return 0;
    const p = ringValue.value / t;
    return p < 0 ? 0 : p > 1 ? 1 : p;
  });

  /**
   * Where the arc is headed, not where it is: it moves once per tap instead of
   * every frame of the chase. For things whose props can't take Reanimated's
   * synchronous path (text colour, SVG): following the chase cost a full
   * layout pass on every frame, which read as lag under rapid taps. While a
   * ceremony counts up (follow off) it rides the arc itself.
   */
  const headedProgress = useDerivedValue(() => {
    const t = targetSv.value;
    if (t <= 0) return 0;
    const p = (ringFollow.value === 1 ? ringTarget.value : ringValue.value) / t;
    return p < 0 ? 0 : p > 1 ? 1 : p;
  });

  /** One integrator drives both fill and pulse; nothing restarts per tap. */
  useFrameCallback((frame) => {
    const ms = frame.timeSincePreviousFrame;
    if (ms == null) return;
    const dt = Math.min(ms, MAX_FRAME_MS) / 1000;
    if (ringFollow.value === 1 && (ringValue.value !== ringTarget.value || ringVel.value !== 0)) {
      const dx = ringValue.value - ringTarget.value;
      ringVel.value += (-RING_K * dx - RING_C * ringVel.value) * dt;
      ringValue.value += ringVel.value * dt;
      if (Math.abs(ringValue.value - ringTarget.value) < RING_REST && Math.abs(ringVel.value) < RING_REST) {
        ringValue.value = ringTarget.value;
        ringVel.value = 0;
      }
    }
    if (pulsePos.value !== 0 || pulseVel.value !== 0) {
      pulseVel.value += (-PULSE_K * pulsePos.value - PULSE_C * pulseVel.value) * dt;
      pulsePos.value += pulseVel.value * dt;
      if (Math.abs(pulsePos.value) < 0.0002 && Math.abs(pulseVel.value) < 0.002) {
        pulsePos.value = 0;
        pulseVel.value = 0;
      }
      ringPulse.value = 1 + Math.min(PULSE_MAX, Math.max(PULSE_MIN, pulsePos.value));
    }
  });

  /**
   * Where the arc should rest for a total. In-one-go Counters are all or
   * nothing: the arc stays empty until one attempt reaches the target, then
   * fills completely.
   */
  const ringFor = useCallback((total: number) => {
    const { goal, target } = argsRef.current.counter;
    return goal === 'single' && target != null && total < target ? 0 : total;
  }, []);

  const show = useCallback(
    (total: number) => {
      displayed.value = total;
      ringTarget.value = ringFor(total);
    },
    [displayed, ringFor, ringTarget],
  );

  /** Authoritative total from a query; applied only when it is safe. */
  const syncFromDb = useCallback(
    (total: number) => {
      const ceremonyRunning = argsRef.current.ceremony.current?.isRunning() ?? false;
      if (ceremonyRunning || ceremonyPending.current) return;
      if (!ledger.load(total)) return;
      show(total);
      if (!loaded.current) {
        // Nothing to glide from on first paint: land on the value.
        ringValue.value = ringFor(total);
        loaded.current = true;
      }
    },
    [ledger, ringFor, ringValue, show],
  );

  const fireMicro = useCallback(() => {
    // The arc pulses; the number holds still.
    pulseVel.value = Math.min(pulseVel.value + PULSE_KICK, PULSE_KICK_MAX);
    // Restart, don't queue.
    burst.value = 0;
    burst.value = withTiming(1, { duration: BURST_MS, easing: Easing.out(Easing.quad) });
  }, [burst, pulseVel]);

  const resyncFromDb = useCallback(() => {
    argsRef.current.port
      .readCurrentTotal()
      .then((total) => {
        if (ledger.pending === 0 && ledger.load(total)) {
          if (!(argsRef.current.ceremony.current?.isRunning() ?? false)) show(total);
          argsRef.current.onSettled(total);
        }
      })
      .catch((e) => logger.error('counter.resync_failed', undefined, e));
  }, [ledger, show]);

  const settle = useCallback(
    (authoritative: number | null) => {
      const decision = authoritative == null ? ledger.fail() : ledger.settle(authoritative);
      if (decision.needsRead) resyncFromDb();
      else if (decision.reconcileTo != null) argsRef.current.onSettled(decision.reconcileTo);
      return decision;
    },
    [ledger, resyncFromDb],
  );

  // ------------------------------------------------------------------ ADD ---
  const add = useCallback(
    (value: number, opts: AddOptions = {}) => {
      const s = argsRef.current;
      // First line: the press must be felt instantly.
      haptics.progressPress();
      const goal = s.counter.target;
      const inCurrent = opts.loggedAt == null || dateInWindow(s.window, localDateOf(opts.loggedAt) as CalendarDate);
      const ceremonyRunning = s.ceremony.current?.isRunning() ?? false;

      const { before, after } = ledger.begin(inCurrent ? value : 0);
      const crossingLikely = inCurrent && goal != null && goal > 0 && before < goal && after >= goal;
      if (crossingLikely) ceremonyPending.current = true;

      // The tally moved, so it sounds — including the tap that completes the
      // target (top of the scale). A running ceremony keeps the stage.
      if (!ceremonyRunning) s.sounds.playBump(goal != null && goal > 0 ? ledger.total / goal : 0);

      // Hold the number still once a crossing is predicted: the ceremony is
      // about to count it up from zero.
      if (!ceremonyPending.current && !ceremonyRunning) {
        show(ledger.total);
        if (!s.reduceMotion()) fireMicro();
      }

      const outcome = s.port
        .record({ counterId: s.counter.id, value, note: opts.note, loggedAt: opts.loggedAt })
        .then((res) => {
          if (crossingLikely) ceremonyPending.current = false;
          settle(res.inCurrentPeriod ? res.after : null);
          const running = s.ceremony.current?.isRunning() ?? false;
          if (res.ceremony) {
            // Count up to the mirror: taps banked behind this one belong in it.
            s.ceremony.current?.run(ledger.total);
          } else if (!ceremonyPending.current && !running) {
            // A predicted crossing the DB says was not one: release the held display.
            show(ledger.total);
            if (crossingLikely && !s.reduceMotion()) fireMicro();
          }
          return res;
        })
        .catch((error) => {
          if (crossingLikely) ceremonyPending.current = false;
          logger.error('progress.write_failed', { counterId: s.counter.id }, error);
          settle(null);
          s.onWriteFailed(toAppError(error, 'progress_write_failed').userMessage);
          return null;
        });
      s.onAdded({ value, inCurrent, outcome });
    },
    [fireMicro, ledger, settle, show],
  );

  /** Immediate Undo: deletes the exact entry the add created (docs/06). */
  const undo = useCallback(
    async (last: LastAdd) => {
      const s = argsRef.current;
      haptics.selection();
      const res = await last.outcome;
      if (!res) return;
      if (res.inCurrentPeriod) {
        ledger.begin(-res.value);
        if (!(s.ceremony.current?.isRunning() ?? false)) show(ledger.total);
      } else {
        ledger.begin(0);
      }
      try {
        await s.port.deleteEntry(res.entryId);
      } catch (error) {
        logger.error('progress.undo_failed', undefined, error);
        s.onWriteFailed(toAppError(error, 'progress_write_failed').userMessage);
      }
      settle(null);
    },
    [ledger, settle, show],
  );

  // Down on press-in and stay down; tap mode commits on press.
  const onPressIn = useCallback(() => {
    const s = argsRef.current;
    if (s.counter.mode === 'tap') s.sounds.playPress();
    buttonPress.value = withTiming(1, { duration: PRESS_IN_MS, easing: Easing.out(Easing.quad) });
    if (s.counter.mode === 'tap') add(1);
    else haptics.selection();
  }, [add, buttonPress]);

  const onPressOut = useCallback(() => {
    if (argsRef.current.counter.mode === 'tap') argsRef.current.sounds.playRelease();
    buttonPress.value = withSpring(0, RELEASE_SPRING);
  }, [buttonPress]);

  return {
    add,
    undo,
    onPressIn,
    onPressOut,
    syncFromDb,
    ledger,
    values: { displayed, burst, buttonPress, ringValue, ringTarget, ringVel, ringFollow, ringPulse, ringProgress, headedProgress },
  };
}
