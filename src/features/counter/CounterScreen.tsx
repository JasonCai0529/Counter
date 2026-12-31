import { useQueryClient } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import LottieView from 'lottie-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text } from '../../shared/components/Text';
import Animated, { interpolateColor, useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { CounterReadModel, RecentPeriod } from '../../data/queries/readModels';
import { windowTotal } from '../../data/repositories/progressRepository';
import type { StopOutcome } from '../../data/repositories/timerRepository';
import { startOfLocalDate } from '../../domain/period/calendarDate';
import { liveMinutes, MIN_SESSION_MS } from '../../domain/timer/session';
import { ceremonyLeaf, PERIOD_THIS, timeLeft, windowRange } from '../../domain/period/format';
import { useSounds } from '../../platform/audio/sounds';
import { haptics } from '../../platform/haptics/haptics';
import { playWindow } from '../../domain/reward/types';
import { playableRewardUri } from '../../platform/media/rewardFiles';
import { preferences } from '../../platform/preferences/preferences';
import { reconcileRemindersSoon } from '../../platform/notifications/notifications';
import { useDb } from '../../services/DatabaseProvider';
import { invalidateCounter, refreshAfterWrites, useCounterServices } from '../../services/useCounterServices';
import { confirm, Icon, IconButton, TextButton } from '../../shared/components';
import { formatDuration } from '../../shared/formatting/duration';
import { amountText, entryText, spokenAmount } from '../../shared/formatting/measure';
import { formatClock } from '../../shared/formatting/time';
import { formatDelta, formatValue } from '../../shared/formatting/numbers';
import { useNow } from '../../shared/hooks/useNow';
import { useReduceMotion } from '../../shared/hooks/useReduceMotion';
import { AppError, userMessageOf } from '../../shared/errors/AppError';
import { createStyles, FONT, SCRIM_MAX, space, useTheme } from '../../shared/theme';
import { AmountEntrySheet, type AmountSubmission } from './amount/AmountEntrySheet';
import { CounterRecentPeriods } from './CounterRecentPeriods';
import { AnimatedProgressNumber, formatWorklet } from './interaction/AnimatedProgressNumber';
import { AudioReward } from './interaction/AudioReward';
import { CeremonyMessage } from './interaction/CeremonyMessage';
import { CeremonyPage } from './interaction/CeremonyPage';
import { CeremonyReel } from './interaction/CeremonyReel';
import { CounterAddButton } from './interaction/CounterAddButton';
import { CheckReadout } from './interaction/CheckReadout';
import { CounterCompleteButton } from './interaction/CounterCompleteButton';
import { CounterParticles } from './interaction/CounterParticles';
import { CounterProgressRing, RING_HOLE, RING_SIZE } from './interaction/CounterProgressRing';
import { ceremonyMessage } from './interaction/messages';
import { type CeremonyReward, useCeremonyController } from './interaction/useCeremonyController';
import { type LastAdd, useCounterInteractionController } from './interaction/useCounterInteractionController';
import { RewardNudge, type RewardNudgeHandle } from './RewardNudge';
import { TimerReadout } from './timer/TimerReadout';
import { Toast, type ToastHandle, UndoBar, type UndoBarHandle } from './UndoBar';

const CARD_PAD = 16;
const CARD_SIZE = RING_SIZE + CARD_PAD * 2;
/** The button rides up toward the ring; paid back below so the ring stays put. */
const BUTTON_LIFT = 24;
const BURST_SIZE = 360;
const BURST_BLEED = 40;
const HEADER_H = 44;
const HEADER_SAFE = 64;
/** Reminder reconciliation after a burst of taps, not per tap. */
const RECONCILE_DEBOUNCE_MS = 1500;
/** Pause in tapping after which non-visual bookkeeping catches up. */
const QUIET_MS = 450;

/**
 * The Counter screen (docs/03): recording first, current-progress second.
 * Header → progress stage → Add → recent periods → period context → History
 * and Statistics entry points. Nothing statistical runs on the tap path.
 */
export function CounterScreen({ detail }: { detail: CounterReadModel }) {
  const styles = useStyles();
  const { color, progress: ramps } = useTheme();
  const { counter, window } = detail;
  const db = useDb();
  const qc = useQueryClient();
  const services = useCounterServices();
  const sounds = useSounds();
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();
  const { reduceMotionRef, reduceMotion } = useReduceMotion();
  const now = useNow();
  const lottieRef = useRef<LottieView>(null);
  const flipperRef = useRef<View>(null);
  const undoRef = useRef<UndoBarHandle>(null);
  const toastRef = useRef<ToastHandle>(null);
  const nudgeRef = useRef<RewardNudgeHandle>(null);
  const lastAdd = useRef<LastAdd | null>(null);
  const [amountOpen, setAmountOpen] = useState(false);
  /** Bumped on each open so the sheet starts fresh (remount, not effect). */
  const [amountSession, setAmountSession] = useState(0);
  const openAmount = useCallback(() => {
    setAmountSession((n) => n + 1);
    setAmountOpen(true);
  }, []);
  const [settledTotal, setSettledTotal] = useState(detail.currentTotal);
  const reconcileTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const active = counter.status === 'active';
  const targeted = counter.target != null;
  /** A timer (D-039): the button starts and stops a session; stopping is its Add. */
  const timed = counter.measure === 'time';
  const [runningSince, setRunningSince] = useState<number | null>(counter.timerStartedAt);
  // The read model is the truth when it moves (stopped elsewhere, archived, restored).
  const [seenStart, setSeenStart] = useState(counter.timerStartedAt);
  if (seenStart !== counter.timerStartedAt) {
    setSeenStart(counter.timerStartedAt);
    setRunningSince(counter.timerStartedAt);
  }
  /** The next record through the port is a Stop, not a typed amount. */
  const stopping = useRef(false);
  /** The latest stop, so Undo can resume that very session. */
  const lastStop = useRef<StopOutcome | null>(null);
  /** Target reached only by a single uninterrupted attempt (always targeted). */
  const oneGo = counter.goal === 'single' && targeted;
  /** Done or not (D-041): a Complete key in place of +, once per period. */
  const check = counter.measure === 'check';
  const [checkDone, setCheckDone] = useState(detail.currentTotal >= 1);

  // Resolved once per load, never at reward time: a DB/file hit between the
  // burst and the clip would put a visible gap there. Missing files → null.
  const reward = useMemo<CeremonyReward | null>(() => {
    const uri = playableRewardUri(detail.reward);
    if (!uri || !detail.reward) return null;
    const { startMs, endMs } = playWindow(detail.reward);
    return { kind: detail.reward.kind, uri, name: detail.reward.originalName, durationMs: detail.reward.durationMs, startMs, endMs };
  }, [detail.reward]);
  const rewardRef = useRef(reward);
  rewardRef.current = reward;

  const ceremonyHandle = useRef<{ run: (after: number) => void; isRunning: () => boolean } | null>(null);

  /**
   * Bookkeeping that follows a burst of taps — the VoiceOver label (a React
   * render of this whole screen), cache invalidation and reminder
   * reconciliation — waits until tapping pauses. Doing it per settled write
   * put a full re-render between rapid taps, which read as lag on device.
   */
  const quietTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onSettled = useCallback(
    (total: number) => {
      if (check) setCheckDone(total >= 1);
      if (quietTimer.current) clearTimeout(quietTimer.current);
      quietTimer.current = setTimeout(() => {
        quietTimer.current = null;
        setSettledTotal(total);
        // Mark derived reads stale without refetching hidden screens.
        invalidateCounter(qc, counter.id, { refetchActive: false });
      }, QUIET_MS);
      if (reconcileTimer.current) clearTimeout(reconcileTimer.current);
      if (detail.reminder?.enabled) {
        reconcileTimer.current = setTimeout(() => reconcileRemindersSoon(db.read, 'progress'), RECONCILE_DEBOUNCE_MS);
      }
    },
    [check, counter.id, db.read, detail.reminder?.enabled, qc],
  );

  const controller = useCounterInteractionController({
    counter,
    window,
    sounds,
    reduceMotion: () => reduceMotionRef.current,
    ceremony: ceremonyHandle,
    port: {
      record: (input) => {
        if (!stopping.current) return services.recordProgress(input);
        stopping.current = false;
        return services.stopTimer(counter.id).then((res) => {
          if (!res) throw new AppError('validation', { userMessage: 'That session was too short to keep.' });
          lastStop.current = res;
          return res;
        });
      },
      deleteEntry: (entryId) => {
        const stop = lastStop.current;
        if (stop && stop.entryIds.includes(entryId)) {
          // Undo a Stop: the session's time comes off and it runs on from its start.
          lastStop.current = null;
          return services.undoTimerStopRaw(stop).then((r) => {
            if (r.resumed) setRunningSince(stop.startedAt);
            return r;
          });
        }
        return services.deleteEntryRaw(entryId);
      },
      readCurrentTotal: () => windowTotal(db.read, counter.id, window, counter.goal),
    },
    onWriteFailed: (message) => {
      if (check) setCheckDone(controller.ledger.total >= 1);
      haptics.destructiveConfirmation();
      undoRef.current?.hide();
      toastRef.current?.show(message, 'error');
    },
    onSettled,
    onAdded: (add) => {
      lastAdd.current = add;
      if (check) {
        undoRef.current?.show(add.inCurrent ? 'Marked done' : `Marked done for an earlier ${counter.period === 'daily' ? 'day' : 'period'}`);
        return;
      }
      // One-go attempts don't add up, so they aren't shown as "+n".
      const what = timed
        ? oneGo
          ? `a session of ${formatDuration(add.value)}`
          : entryText(counter, add.value)
        : oneGo
          ? `an attempt of ${formatValue(add.value)}${counter.unit ? ` ${counter.unit}` : ''}`
          : // A tap is always one of the unit, so "+1" says it without "+1 sessions".
            formatDelta(add.value, counter.mode === 'tap' ? '' : counter.unit);
      const text = add.inCurrent ? `Recorded ${what}` : `Recorded ${what} for an earlier ${counter.period === 'daily' ? 'day' : 'period'}`;
      undoRef.current?.show(text);
    },
  });
  const v = controller.values;

  const ceremony = useCeremonyController({
    displayed: v.displayed,
    ringValue: v.ringValue,
    ringTarget: v.ringTarget,
    ringVel: v.ringVel,
    ringFollow: v.ringFollow,
    totalNow: () => controller.ledger.total,
    target: () => counter.target,
    reward: () => rewardRef.current,
    reduceMotion: () => reduceMotionRef.current,
    playCeremony: sounds.playCeremony,
    pickMessage: () => ceremonyMessage(counter.period),
    screenHeight,
    lottieRef,
    flipperRef,
    // The ceremony owns the stage: transient chrome steps aside.
    onStart: () => undoRef.current?.hide(),
    onFinished: () => {
      setSettledTotal(controller.ledger.total);
      // First celebration with no personal reward: suggest one, once per Counter.
      if (active && !rewardRef.current && !preferences.hasSeenRewardNudge(counter.id)) {
        preferences.setSeenRewardNudge(counter.id);
        nudgeRef.current?.show();
      }
    },
  });
  ceremonyHandle.current = ceremony;

  // Authoritative totals from the read model (initial load, day rollover,
  // corrections made in History) — applied only when no write is pending.
  const { syncFromDb, ledger } = controller;
  useEffect(() => {
    syncFromDb(detail.currentTotal);
    // Mirrors an external source (the DB read model) into the a11y label.
    if (ledger.pending === 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSettledTotal(detail.currentTotal);
      setCheckDone(detail.currentTotal >= 1);
    }
    // Keyed on the read model only: re-renders must never re-apply a stale total.
  }, [detail.currentTotal, window.start, syncFromDb, ledger]);

  useEffect(
    () => () => {
      if (reconcileTimer.current) clearTimeout(reconcileTimer.current);
      if (quietTimer.current) clearTimeout(quietTimer.current);
    },
    [],
  );

  // Leaving (back, swipe or a pushed screen): bookkeeping that was waiting for
  // a pause in tapping happens now, so the Dashboard is current on arrival.
  useFocusEffect(
    useCallback(
      () => () => {
        if (quietTimer.current) {
          clearTimeout(quietTimer.current);
          quietTimer.current = null;
        }
        if (reconcileTimer.current) {
          clearTimeout(reconcileTimer.current);
          reconcileTimer.current = null;
          reconcileRemindersSoon(db.read, 'progress');
        }
        void refreshAfterWrites(db, qc, counter.id);
      },
      [counter.id, db, qc],
    ),
  );

  const announce = useCallback(
    (total: number) => {
      const unit = counter.unit ? ` ${counter.unit}` : '';
      const when = PERIOD_THIS[counter.period].toLowerCase();
      if (check) {
        const span = counter.period === 'lifetime' ? '' : ` ${when}`;
        return total >= 1 ? `Done${span}` : `Not done${span} yet`;
      }
      if (timed) {
        const spoken = spokenAmount(counter, total) || '0 minutes';
        if (oneGo)
          return total >= counter.target!
            ? `Target reached in one sitting ${when}. Longest session ${spoken}`
            : `Longest session ${when}: ${spoken} of ${spokenAmount(counter, counter.target!)}`;
        return targeted ? `${spoken} of ${spokenAmount(counter, counter.target!)} ${when}` : `${spoken} ${when}`;
      }
      if (oneGo) {
        return total >= counter.target!
          ? `Target reached in one go ${when}. Best attempt ${formatValue(total)}${unit}`
          : `Best attempt ${when}: ${formatValue(total)} of ${formatValue(counter.target!)}${unit} in one go`;
      }
      return targeted
        ? `${formatValue(total)} of ${formatValue(counter.target!)}${unit} ${PERIOD_THIS[counter.period].toLowerCase()}`
        : `${formatValue(total)}${unit} ${PERIOD_THIS[counter.period].toLowerCase()}`;
    },
    [check, counter, oneGo, targeted, timed],
  );

  /** Where the arc rests for a committed total (one-go arcs fill only at the target). */
  const restRing = useCallback(() => {
    const total = controller.ledger.total;
    v.ringTarget.value = oneGo && total < counter.target! ? 0 : total;
  }, [controller.ledger, counter.target, oneGo, v.ringTarget]);

  const toggleTimer = useCallback(() => {
    if (!active) return;
    const now = Date.now();
    if (runningSince == null) {
      // Start: the press is felt and heard, then the clock runs from now.
      sounds.playClick();
      setRunningSince(now);
      services
        .startTimer(counter.id)
        .then(({ startedAt }) => setRunningSince(startedAt))
        .catch((e: unknown) => {
          setRunningSince(null);
          restRing();
          toastRef.current?.show(userMessageOf(e), 'error');
        });
      return;
    }
    const start = runningSince;
    setRunningSince(null);
    if (now - start < MIN_SESSION_MS) {
      // A slip of the finger: nothing to keep.
      restRing();
      void services.discardTimer(counter.id);
      return;
    }
    // Stop is the timer's Add: MICRO now, the write decides any CEREMONY.
    stopping.current = true;
    controller.add(liveMinutes(start, now, startOfLocalDate(window.start)));
  }, [active, controller, counter.id, restRing, runningSince, services, sounds, window.start]);

  const discardSession = useCallback(async () => {
    const start = runningSince;
    if (start == null) return;
    haptics.destructiveConfirmation();
    const ok = await confirm({
      title: 'Discard this session?',
      message: `The time since ${formatClock(start)} won’t be recorded.`,
      confirmLabel: 'Discard session',
      destructive: true,
    });
    if (!ok) return;
    setRunningSince(null);
    restRing();
    services.discardTimer(counter.id).catch((e: unknown) => toastRef.current?.show(userMessageOf(e), 'error'));
  }, [counter.id, restRing, runningSince, services]);

  const onAccessibilityAdd = useCallback(() => {
    if (timed) {
      const wasRunning = runningSince != null;
      toggleTimer();
      setTimeout(() => AccessibilityInfo.announceForAccessibility(wasRunning ? `Timer stopped. ${announce(controller.ledger.total)}` : 'Timer started'), 250);
      return;
    }
    if (check) {
      if (controller.ledger.total >= 1) return;
      setCheckDone(true);
      controller.add(1);
      setTimeout(() => AccessibilityInfo.announceForAccessibility(`Completed. ${announce(controller.ledger.total)}`), 250);
      return;
    }
    if (counter.mode === 'tap') {
      controller.add(1);
      setTimeout(() => AccessibilityInfo.announceForAccessibility(`Recorded. ${announce(controller.ledger.total)}`), 250);
    } else openAmount();
  }, [announce, check, controller, counter.mode, openAmount, runningSince, timed, toggleTimer]);

  const onPressIn = useCallback(() => {
    nudgeRef.current?.hide();
    if (check) {
      // Once per period: a second press (before the button has re-rendered) is nothing.
      if (controller.ledger.total >= 1) return;
      setCheckDone(true);
    }
    controller.onPressIn();
    if (timed) toggleTimer();
    else if (counter.mode === 'amount') openAmount();
  }, [check, controller, counter.mode, openAmount, timed, toggleTimer]);

  const submitAmount = useCallback(
    (s: AmountSubmission) => {
      // Confirm is where an amount add happens, so this is where it clicks.
      sounds.playClick();
      setAmountOpen(false);
      controller.add(s.value, { note: s.note, loggedAt: s.loggedAt });
    },
    [controller, sounds],
  );

  const onUndo = useCallback(() => {
    const last = lastAdd.current;
    lastAdd.current = null;
    if (last) {
      if (check) setCheckDone(false);
      void controller.undo(last);
    }
  }, [check, controller]);

  /** After Undo has gone: this period back to not done (D-041). */
  const markNotDone = useCallback(async () => {
    const ok = await confirm({
      title: 'Mark as not done?',
      message: counter.period === 'lifetime' ? 'Its completion comes off your history.' : `${PERIOD_THIS[counter.period]}’s completion comes off your history.`,
      confirmLabel: 'Remove completion',
      destructive: true,
    });
    if (!ok) return;
    lastAdd.current = null;
    undoRef.current?.hide();
    setCheckDone(false);
    services.clearCheck(counter.id).catch((e: unknown) => {
      setCheckDone(controller.ledger.total >= 1);
      toastRef.current?.show(userMessageOf(e), 'error');
    });
  }, [controller.ledger, counter.id, counter.period, services]);

  /** An earlier ring opens that period's own page, ring and Add included (D-048). */
  const openPast = useCallback(
    (period: RecentPeriod) => {
      nudgeRef.current?.hide();
      haptics.selection();
      router.push(`/counter/${counter.id}/period/${period.key}`);
    },
    [counter.id],
  );

  // ----------------------------------------------------------------- STYLES
  // Worklets must capture shared values only. Referencing `ceremony.values.x`
  // would capture the whole controller object (refs included) and freeze it.
  const { dim, veil, cardFlip, cardScale, pageIn } = ceremony.values;
  const { headedProgress } = v;
  const dimStyle = useAnimatedStyle(() => ({ opacity: dim.value * SCRIM_MAX }));
  const veilStyle = useAnimatedStyle(() => ({ opacity: veil.value * SCRIM_MAX }));
  /**
   * The number wears the arc's colour at the number's own position on the
   * ramp. `color` can't be updated synchronously, so it steps with the count
   * rather than following every frame of the arc's chase.
   */
  const numberStyle = useAnimatedStyle(() => ({
    color: targeted ? interpolateColor(headedProgress.value, ramps.stops, ramps.textRamp) : color.textPrimary,
  }));
  /**
   * No preserve-3d in RN: each face carries its own perspective and rotation,
   * and the native video is never inside this subtree (protected workaround).
   */
  const backPanelStyle = useAnimatedStyle(() => ({
    opacity: cardFlip.value > 0.5 ? 1 : 0,
    transform: [{ perspective: 900 }, { rotateY: `${180 + cardFlip.value * 180}deg` }],
  }));
  const frontStyle = useAnimatedStyle(() => ({
    // The ring steps back while the period's page is up (D-052).
    opacity: (cardFlip.value > 0.5 ? 0 : 1) * (1 - Math.min(1, Math.max(0, pageIn.value))),
    transform: [{ perspective: 900 }, { rotateY: `${cardFlip.value * 180}deg` }, { scale: cardScale.value * (1 - 0.1 * pageIn.value) }],
  }));

  const left = timeLeft(window, now);
  const range = windowRange(window);
  const targetLabel = targeted ? (timed ? amountText(counter, counter.target!) : formatValue(counter.target!)) : '';
  const ceremonyPageLeaf = useMemo(() => ceremonyLeaf(window, check ? 'Once' : targetLabel), [window, check, targetLabel]);
  const running = timed && runningSince != null;
  /**
   * "6 more to 20" in the ring's opening, written by a worklet from the same
   * count as the number, so it keeps pace with taps without a render.
   */
  const targetNumber = counter.target ?? 0;
  const remainingFormat = (n: number) => {
    'worklet';
    const left = targetNumber - n;
    return left > 0 ? `${formatWorklet(left)} more to ${targetLabel}` : 'Target reached';
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: Math.max(insets.bottom, 16) }]}>
      <Animated.View style={[styles.dimLayer, dimStyle]} pointerEvents="none" />

      <View style={styles.header}>
        <Text style={styles.headerTitle} numberOfLines={1} accessibilityRole="header">
          {counter.title}
        </Text>
        <IconButton icon="chevronLeft" onPress={() => router.back()} accessibilityLabel="Back" />
        <IconButton icon="gear" onPress={() => router.push(`/counter/${counter.id}/settings`)} accessibilityLabel={`${counter.title} settings`} />
      </View>

      {!active ? (
        <View style={styles.inactive} accessibilityLiveRegion="polite">
          <Text style={styles.inactiveText}>
            {counter.status === 'completed' ? 'Completed. Reopen it in settings to add progress.' : 'Archived. Restore it in settings to add progress.'}
          </Text>
        </View>
      ) : null}

      <View style={styles.stage} accessible accessibilityLabel={running ? `Timer running since ${formatClock(runningSince!)}. ${announce(settledTotal)}` : announce(settledTotal)} accessibilityHint={targeted ? undefined : 'No target set'}>
        <Animated.View ref={flipperRef} style={styles.flipper}>
          <Animated.View style={[styles.card, frontStyle]}>
            <CounterProgressRing
              progress={v.ringProgress}
              pulse={v.ringPulse}
              targetless={!targeted}
              solid={oneGo || check}
              tickColor={color.background}
              footer={
                check ? (
                  <Text style={styles.targetlessCaption}>{counter.period === 'lifetime' ? 'One time' : PERIOD_THIS[counter.period]}</Text>
                ) : oneGo ? (
                  <View style={styles.oneGoFooter}>
                    <Text style={styles.targetValue}>{targetLabel}</Text>
                    <Text style={styles.oneGoCaption}>{timed ? 'in one sitting' : 'in one go'}</Text>
                  </View>
                ) : targeted && !timed ? (
                  <AnimatedProgressNumber value={v.displayed} initial={detail.currentTotal} format={remainingFormat} style={[styles.remaining, numberStyle]} />
                ) : targeted ? (
                  <Text style={styles.targetValue}>{targetLabel}</Text>
                ) : (
                  <Text style={styles.targetlessCaption}>{PERIOD_THIS[counter.period]}</Text>
                )
              }
            >
              {check ? (
                <CheckReadout displayed={v.displayed} />
              ) : timed ? (
                <View style={styles.readout}>
                  <TimerReadout
                    runningSince={runningSince}
                    windowStartMs={startOfLocalDate(window.start)}
                    base={() => controller.ledger.total}
                    oneSitting={oneGo}
                    target={counter.target}
                    displayed={v.displayed}
                    ringTarget={v.ringTarget}
                    initial={detail.currentTotal}
                    periodWord={PERIOD_THIS[counter.period].toLowerCase()}
                    numberStyle={numberStyle}
                  />
                  {runningSince == null && oneGo ? <Text style={styles.bestCaption}>longest session</Text> : null}
                </View>
              ) : (
              <View style={styles.readout}>
                <AnimatedProgressNumber value={v.displayed} initial={detail.currentTotal} style={[styles.bigNumber, numberStyle]} />
                {targeted && !oneGo ? (
                  <Text style={styles.unit} numberOfLines={1}>
                    {`of ${targetLabel}${counter.unit ? ` ${counter.unit}` : ''}`}
                  </Text>
                ) : counter.unit ? (
                  <Text style={styles.unit} numberOfLines={1}>
                    {counter.unit}
                  </Text>
                ) : null}
                {oneGo ? <Text style={styles.bestCaption}>best attempt</Text> : null}
              </View>
              )}
            </CounterProgressRing>
            <Animated.View style={[styles.cardVeil, veilStyle]} pointerEvents="none" />
          </Animated.View>
          <Animated.View style={[styles.backPanel, backPanelStyle]} pointerEvents="none" />
        </Animated.View>

        {/* Pre-mounted and hidden until the crossing, like the particles. */}
        {targeted ? <CeremonyPage leaf={ceremonyPageLeaf} pageIn={ceremony.values.pageIn} tearOff={ceremony.values.tearOff} /> : null}

        {ceremony.reward?.kind === 'video' ? (
          <CeremonyReel uri={ceremony.reward.uri} box={CARD_SIZE} open={ceremony.values.leap} dy={ceremony.values.leapDy} playing={ceremony.reelPlaying} onEnd={ceremony.dismiss} />
        ) : null}

        <View style={styles.lottieWrap} pointerEvents="none">
          <LottieView ref={lottieRef} source={require('../../../assets/burst.json')} style={styles.lottie} autoPlay={false} loop={false} resizeMode="cover" />
        </View>
      </View>

      <CeremonyMessage text={ceremony.message} progress={ceremony.values.messageOpacity} style={styles.message} />

      <View style={styles.buttonZone}>
        <CounterParticles progress={v.burst} />
        {check ? (
          <CounterCompleteButton
            progress={v.ringProgress}
            press={v.buttonPress}
            done={checkDone}
            disabled={!active}
            accessibilityHint={announce(settledTotal)}
            onPressIn={onPressIn}
            onPressOut={controller.onPressOut}
            onAccessibilityTap={onAccessibilityAdd}
          />
        ) : (
        <CounterAddButton
          progress={v.ringProgress}
          press={v.buttonPress}
          label={counter.mode === 'tap' ? '+1' : '+'}
          icon={timed ? <Icon name={running ? 'stop' : 'play'} size={40} tint="#F4F6F7" strokeWidth={2} /> : undefined}
          disabled={!active}
          accessibilityLabel={timed ? (running ? 'Stop timer' : 'Start timer') : counter.mode === 'tap' ? 'Add one' : oneGo ? 'Log an attempt' : 'Add an amount'}
          accessibilityHint={announce(settledTotal)}
          onPressIn={onPressIn}
          onPressOut={controller.onPressOut}
          onAccessibilityTap={onAccessibilityAdd}
        />
        )}
      </View>

      {check && active ? (
        // Beneath Complete: a way back once Undo has gone.
        <View style={styles.timerRow}>
          {checkDone ? <TextButton label="Mark as not done" tone="subtle" onPress={markNotDone} testID="check-undo" /> : null}
        </View>
      ) : null}

      {timed && active ? (
        // Beneath Start/Stop: when the session began (and a way out), or time to add by hand.
        <View style={styles.timerRow}>
          {running ? (
            <>
              <Text style={styles.timerSince}>Started {formatClock(runningSince!)}</Text>
              <TextButton label="Discard" tone="subtle" onPress={discardSession} testID="timer-discard" />
            </>
          ) : (
            <TextButton label="Add time by hand" onPress={openAmount} testID="timer-add-time" />
          )}
        </View>
      ) : null}

      <View style={styles.stripWrap}>
        <CounterRecentPeriods
          rows={detail.recent}
          target={counter.target}
          // Per tap, not per frame: SVG props would cost a layout pass every frame.
          live={v.ringTarget}
          liveTotal={settledTotal}
          allOrNothing={oneGo}
          check={check}
          onPressPast={openPast}
          format={timed ? formatDuration : undefined}
        />
      </View>

      <Pressable
        style={styles.periodBar}
        onPress={() => {
          haptics.selection();
          router.push(`/counter/${counter.id}/history`);
        }}
        accessibilityRole="button"
        accessibilityLabel={`${PERIOD_THIS[counter.period]}, ${range}${left ? `, ${left}` : ''}. Open history`}
      >
        <Text style={styles.periodText}>{counter.period === 'lifetime' ? range : `${PERIOD_THIS[counter.period]}, ${range}`}</Text>
        {left ? <Text style={styles.periodDim}>{left}</Text> : null}
      </Pressable>

      <View style={styles.bar}>
        <Pressable style={({ pressed }) => [styles.barItem, pressed && styles.barPressed]} onPress={() => router.push(`/counter/${counter.id}/history`)} accessibilityRole="button" accessibilityLabel="History">
          <Icon name="history" size={19} tint={color.accent} strokeWidth={2} />
          <Text style={styles.barText} maxFontSizeMultiplier={1.1}>History</Text>
        </Pressable>
        <Pressable style={({ pressed }) => [styles.barItem, pressed && styles.barPressed]} onPress={() => router.push(`/counter/${counter.id}/statistics`)} accessibilityRole="button" accessibilityLabel="Statistics">
          <Icon name="chart" size={19} tint={color.accent} strokeWidth={2} />
          <Text style={styles.barText} maxFontSizeMultiplier={1.1}>Statistics</Text>
        </Pressable>
        {targeted ? (
          // Rewards only play on a target crossing, so the entry point lives with targeted Counters.
          <Pressable
            style={({ pressed }) => [styles.barItem, pressed && styles.barPressed]}
            onPress={() => router.push(`/counter/${counter.id}/reward`)}
            accessibilityRole="button"
            accessibilityLabel={detail.reward ? 'Reward clip' : 'Add a reward clip'}
            accessibilityHint="A video or sound that plays when you reach your target"
            testID="reward-link"
          >
            <View>
              <Icon name="gift" size={19} tint={color.accent} strokeWidth={2} />
              {detail.reward ? <View style={styles.rewardDot} /> : null}
            </View>
            <Text style={styles.barText} maxFontSizeMultiplier={1.1}>{detail.reward ? 'Reward' : 'Add reward'}</Text>
          </Pressable>
        ) : null}
      </View>

      {ceremony.reward?.kind === 'audio' ? (
        <AudioReward uri={ceremony.reward.uri} name={ceremony.reward.name} startMs={ceremony.reward.startMs} endMs={ceremony.reward.endMs} onDone={ceremony.dismiss} reduceMotion={reduceMotion} />
      ) : null}

      {ceremony.active && !ceremony.reward ? (
        <Pressable style={styles.dismissCatcher} onPress={ceremony.dismiss} accessibilityRole="button" accessibilityLabel="Target reached. Dismiss celebration" />
      ) : null}

      <UndoBar ref={undoRef} onUndo={onUndo} topOffset={insets.top + 8 + HEADER_H + 4} />
      <Toast ref={toastRef} topInset={insets.top} />
      {targeted ? (
        <RewardNudge
          ref={nudgeRef}
          target={check ? 'the finish' : `${formatValue(counter.target!)}${counter.unit ? ` ${counter.unit}` : ''}${oneGo ? ' in one go' : ''}`}
          bottomInset={Math.max(insets.bottom, 16)}
          onAdd={() => router.push(`/counter/${counter.id}/reward`)}
        />
      ) : null}


      {counter.mode === 'amount' ? (
        <AmountEntrySheet key={amountSession} visible={amountOpen} counter={counter} onCancel={() => setAmountOpen(false)} onSubmit={submitAmount} />
      ) : null}
    </View>
  );
}

const useStyles = createStyles(({ color, progress: ramps }) => ({
  root: { flex: 1, backgroundColor: color.background, alignItems: 'center' },
  dimLayer: { ...StyleSheet.absoluteFill, backgroundColor: color.scrim, zIndex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', alignSelf: 'stretch', paddingHorizontal: space.sm, height: HEADER_H },
  headerTitle: { position: 'absolute', left: HEADER_SAFE, right: HEADER_SAFE, textAlign: 'center', color: color.textPrimary, fontSize: 17, fontWeight: '700' },
  inactive: { marginTop: space.xs, marginHorizontal: space.lg, paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: 12, backgroundColor: color.field },
  inactiveText: { color: color.textPrimary, fontSize: 14, fontWeight: '600', textAlign: 'center' },
  stage: { marginTop: 'auto', alignItems: 'center', justifyContent: 'center', overflow: 'visible', zIndex: 2 },
  flipper: { width: CARD_SIZE, height: CARD_SIZE, alignItems: 'center', justifyContent: 'center' },
  backPanel: { position: 'absolute', top: 0, left: 0, width: CARD_SIZE, height: CARD_SIZE, borderRadius: 40, backgroundColor: color.backPanel, backfaceVisibility: 'hidden' },
  // The ring sits on the screen itself; the face keeps a fill only so the ceremony's flip has a front.
  card: { backfaceVisibility: 'hidden', alignItems: 'center', padding: CARD_PAD, borderRadius: 40, backgroundColor: color.background },
  cardVeil: { ...StyleSheet.absoluteFill, borderRadius: 40, backgroundColor: color.scrim },
  readout: { alignItems: 'center' },
  bigNumber: { fontFamily: FONT.display, color: ramps.textRamp[0], fontSize: 78, fontWeight: '800', fontVariant: ['tabular-nums'], textAlign: 'center', width: RING_HOLE, padding: 0 },
  unit: { marginTop: -6, maxWidth: RING_HOLE, color: color.textSecondary, fontSize: 15, fontWeight: '600', letterSpacing: 0.6 },
  targetValue: { color: ramps.textRamp[ramps.textRamp.length - 1], fontSize: 26, fontWeight: '700', fontVariant: ['tabular-nums'], letterSpacing: 0.2 },
  oneGoFooter: { alignItems: 'center', marginTop: 6 },
  oneGoCaption: { marginTop: -3, color: color.textSecondary, fontSize: 11, fontWeight: '700', letterSpacing: 0.3 },
  bestCaption: { marginTop: 2, color: color.textSecondary, fontSize: 12, fontWeight: '600' },
  targetlessCaption: { color: color.textSecondary, fontSize: 15, fontWeight: '700' },
  lottieWrap: { position: 'absolute', top: -BURST_BLEED, left: -BURST_BLEED, right: -BURST_BLEED, bottom: -BURST_BLEED, alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  lottie: { width: BURST_SIZE, height: BURST_SIZE },
  message: { marginTop: 20, paddingHorizontal: 32, zIndex: 3 },
  buttonZone: { marginTop: -BUTTON_LIFT, marginBottom: BUTTON_LIFT, height: 200, width: 200, alignItems: 'center', justifyContent: 'center' },
  stripWrap: { marginTop: 'auto' },
  // Tucked under the button, inside the zone's empty lower margin.
  timerRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 36, marginTop: -(BUTTON_LIFT + 28) },
  timerSince: { color: color.textSecondary, fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
  periodBar: { marginTop: 10, alignItems: 'center', gap: 2, paddingVertical: 4, paddingHorizontal: 12, minHeight: 44, justifyContent: 'center' },
  periodText: { color: color.textPrimary, fontSize: 13.5, fontWeight: '600' },
  periodDim: { color: color.textSecondary, fontSize: 12 },
  bar: { flexDirection: 'row', alignSelf: 'stretch', marginHorizontal: space.lg, marginTop: space.xs, padding: 4, borderRadius: 18, backgroundColor: color.white },
  barItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, minHeight: 48, paddingVertical: 5, borderRadius: 14 },
  barPressed: { backgroundColor: color.pressed },
  barText: { color: color.accent, fontSize: 13, fontWeight: '700' },
  rewardDot: { position: 'absolute', top: -1, right: -4, width: 7, height: 7, borderRadius: 4, backgroundColor: ramps.textRamp[ramps.textRamp.length - 1] },
  remaining: { fontSize: 13, fontWeight: '700', textAlign: 'center', width: 180, padding: 0 },
  dismissCatcher: { ...StyleSheet.absoluteFill, zIndex: 4 },
}));
