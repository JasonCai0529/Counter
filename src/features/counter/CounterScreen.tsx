import { useQueryClient } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import LottieView from 'lottie-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { CounterReadModel, RecentPeriod } from '../../data/queries/readModels';
import { windowTotal } from '../../data/repositories/progressRepository';
import { localDateOf } from '../../domain/period/calendarDate';
import { dayHeading, PERIOD_THIS, timeLeft, windowRange } from '../../domain/period/format';
import { useSounds } from '../../platform/audio/sounds';
import { haptics } from '../../platform/haptics/haptics';
import { playableRewardUri } from '../../platform/media/rewardFiles';
import { preferences } from '../../platform/preferences/preferences';
import { reconcileRemindersSoon } from '../../platform/notifications/notifications';
import { useDb } from '../../services/DatabaseProvider';
import { invalidateCounter, refreshAfterWrites, useCounterServices } from '../../services/useCounterServices';
import { Icon, IconButton } from '../../shared/components';
import { formatDelta, formatValue } from '../../shared/formatting/numbers';
import { useNow } from '../../shared/hooks/useNow';
import { useReduceMotion } from '../../shared/hooks/useReduceMotion';
import { userMessageOf } from '../../shared/errors/AppError';
import { color, RAMP_STOPS, SCRIM_MAX, space, TEXT_RAMP } from '../../shared/theme';
import { AmountEntrySheet, type AmountSubmission } from './amount/AmountEntrySheet';
import { PastEntrySheet, type PastSubmission } from './amount/PastEntrySheet';
import { CounterRecentPeriods } from './CounterRecentPeriods';
import { AnimatedProgressNumber } from './interaction/AnimatedProgressNumber';
import { AudioReward } from './interaction/AudioReward';
import { CeremonyMessage } from './interaction/CeremonyMessage';
import { CeremonyReel } from './interaction/CeremonyReel';
import { CounterAddButton } from './interaction/CounterAddButton';
import { CounterParticles } from './interaction/CounterParticles';
import { CounterProgressRing, RING_HOLE, RING_SIZE } from './interaction/CounterProgressRing';
import { ceremonyMessage } from './interaction/messages';
import { type CeremonyReward, useCeremonyController } from './interaction/useCeremonyController';
import { type LastAdd, useCounterInteractionController } from './interaction/useCounterInteractionController';
import { RewardNudge, type RewardNudgeHandle } from './RewardNudge';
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
  /** An earlier period being logged from the strip (D-036). */
  const [past, setPast] = useState<{ period: RecentPeriod; session: number } | null>(null);
  const [pastBusy, setPastBusy] = useState(false);
  const [pastError, setPastError] = useState<string | null>(null);
  const pastAdd = useRef<{ entryIds: string[] } | null>(null);
  const [settledTotal, setSettledTotal] = useState(detail.currentTotal);
  const reconcileTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const active = counter.status === 'active';
  const targeted = counter.target != null;
  /** Target reached only by a single uninterrupted attempt (always targeted). */
  const oneGo = counter.goal === 'single' && targeted;

  // Resolved once per load, never at reward time: a DB/file hit between the
  // burst and the clip would put a visible gap there. Missing files → null.
  const reward = useMemo<CeremonyReward | null>(() => {
    const uri = playableRewardUri(detail.reward);
    if (!uri || !detail.reward) return null;
    return { kind: detail.reward.kind, uri, name: detail.reward.originalName, durationMs: detail.reward.durationMs };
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
    [counter.id, db.read, detail.reminder?.enabled, qc],
  );

  const controller = useCounterInteractionController({
    counter,
    window,
    sounds,
    reduceMotion: () => reduceMotionRef.current,
    ceremony: ceremonyHandle,
    port: {
      record: services.recordProgress,
      deleteEntry: services.deleteEntryRaw,
      readCurrentTotal: () => windowTotal(db.read, counter.id, window, counter.goal),
    },
    onWriteFailed: (message) => {
      haptics.destructiveConfirmation();
      undoRef.current?.hide();
      toastRef.current?.show(message, 'error');
    },
    onSettled,
    onAdded: (add) => {
      lastAdd.current = add;
      pastAdd.current = null;
      // One-go attempts don't add up, so they aren't shown as "+n".
      const what = oneGo ? `an attempt of ${formatValue(add.value)}${counter.unit ? ` ${counter.unit}` : ''}` : formatDelta(add.value, counter.unit);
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
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (ledger.pending === 0) setSettledTotal(detail.currentTotal);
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
      if (oneGo) {
        return total >= counter.target!
          ? `Target reached in one go ${when}. Best attempt ${formatValue(total)}${unit}`
          : `Best attempt ${when}: ${formatValue(total)} of ${formatValue(counter.target!)}${unit} in one go`;
      }
      return targeted
        ? `${formatValue(total)} of ${formatValue(counter.target!)}${unit} ${PERIOD_THIS[counter.period].toLowerCase()}`
        : `${formatValue(total)}${unit} ${PERIOD_THIS[counter.period].toLowerCase()}`;
    },
    [counter.period, counter.target, counter.unit, oneGo, targeted],
  );

  const onAccessibilityAdd = useCallback(() => {
    if (counter.mode === 'tap') {
      controller.add(1);
      setTimeout(() => AccessibilityInfo.announceForAccessibility(`Recorded. ${announce(controller.ledger.total)}`), 250);
    } else openAmount();
  }, [announce, controller, counter.mode, openAmount]);

  const onPressIn = useCallback(() => {
    nudgeRef.current?.hide();
    controller.onPressIn();
    if (counter.mode === 'amount') openAmount();
  }, [controller, counter.mode, openAmount]);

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
    const earlier = pastAdd.current;
    if (earlier) {
      pastAdd.current = null;
      services.undoPast(counter.id, earlier.entryIds).catch((e: unknown) => toastRef.current?.show(userMessageOf(e), 'error'));
      return;
    }
    const last = lastAdd.current;
    lastAdd.current = null;
    if (last) void controller.undo(last);
  }, [controller, counter.id, services]);

  const today = localDateOf(now);
  // A lifetime Counter has one period, the current one: the Add button owns it.
  const canLogPast = active && counter.period !== 'lifetime';
  const openPast = useCallback((period: RecentPeriod) => {
    haptics.selection();
    nudgeRef.current?.hide();
    setPastError(null);
    setPast((p) => ({ period, session: (p?.session ?? 0) + 1 }));
  }, []);

  const submitPast = useCallback(
    async (s: PastSubmission) => {
      if (pastBusy) return;
      setPastBusy(true);
      setPastError(null);
      try {
        const res = await services.recordPast({ counterId: counter.id, localDate: s.localDate, value: s.value, note: s.note });
        sounds.playClick();
        haptics.selection();
        lastAdd.current = null;
        pastAdd.current = { entryIds: res.entryIds };
        setPast(null);
        const what = oneGo ? `an attempt of ${formatValue(s.value)}${counter.unit ? ` ${counter.unit}` : ''}` : formatDelta(s.value, counter.unit);
        // Short enough to fit beside Undo: the day is the news here.
        undoRef.current?.show(`${what} for ${dayHeading(s.localDate, localDateOf(Date.now()))}`);
      } catch (e) {
        setPastError(userMessageOf(e));
      } finally {
        setPastBusy(false);
      }
    },
    [counter.id, counter.unit, oneGo, pastBusy, services, sounds],
  );

  // ----------------------------------------------------------------- STYLES
  // Worklets must capture shared values only. Referencing `ceremony.values.x`
  // would capture the whole controller object (refs included) and freeze it.
  const { dim, veil, cardFlip, cardScale } = ceremony.values;
  const { ringProgress } = v;
  const dimStyle = useAnimatedStyle(() => ({ opacity: dim.value * SCRIM_MAX }));
  const veilStyle = useAnimatedStyle(() => ({ opacity: veil.value * SCRIM_MAX }));
  /** The number wears the arc's colour at its own position on the ramp. */
  const numberStyle = useAnimatedStyle(() => ({
    color: targeted ? interpolateColor(ringProgress.value, RAMP_STOPS, TEXT_RAMP) : color.textPrimary,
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
    opacity: cardFlip.value > 0.5 ? 0 : 1,
    transform: [{ perspective: 900 }, { rotateY: `${cardFlip.value * 180}deg` }, { scale: cardScale.value }],
  }));

  const left = timeLeft(window, now);
  const range = windowRange(window);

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

      <View style={styles.stage} accessible accessibilityLabel={announce(settledTotal)} accessibilityHint={targeted ? undefined : 'No target set'}>
        <Animated.View ref={flipperRef} style={styles.flipper}>
          <Animated.View style={[styles.card, frontStyle]}>
            <CounterProgressRing
              progress={v.ringProgress}
              pulse={v.ringPulse}
              targetless={!targeted}
              solid={oneGo}
              tickColor={color.card}
              footer={
                oneGo ? (
                  <View style={styles.oneGoFooter}>
                    <Text style={styles.targetValue}>{formatValue(counter.target!)}</Text>
                    <Text style={styles.oneGoCaption}>in one go</Text>
                  </View>
                ) : targeted ? (
                  <Text style={styles.targetValue}>{formatValue(counter.target!)}</Text>
                ) : (
                  <Text style={styles.targetlessCaption}>{PERIOD_THIS[counter.period]}</Text>
                )
              }
            >
              <View style={styles.readout}>
                <AnimatedProgressNumber value={v.displayed} initial={detail.currentTotal} style={[styles.bigNumber, numberStyle]} />
                {counter.unit ? (
                  <Text style={styles.unit} numberOfLines={1}>
                    {counter.unit}
                  </Text>
                ) : null}
                {oneGo ? <Text style={styles.bestCaption}>best attempt</Text> : null}
              </View>
            </CounterProgressRing>
            <Animated.View style={[styles.cardVeil, veilStyle]} pointerEvents="none" />
          </Animated.View>
          <Animated.View style={[styles.backPanel, backPanelStyle]} pointerEvents="none" />
        </Animated.View>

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
        <CounterAddButton
          progress={v.ringProgress}
          press={v.buttonPress}
          label={counter.mode === 'tap' ? '+1' : '+'}
          disabled={!active}
          accessibilityLabel={counter.mode === 'tap' ? 'Add one' : oneGo ? 'Log an attempt' : 'Add an amount'}
          accessibilityHint={announce(settledTotal)}
          onPressIn={onPressIn}
          onPressOut={controller.onPressOut}
          onAccessibilityTap={onAccessibilityAdd}
        />
      </View>

      <View style={styles.stripWrap}>
        <CounterRecentPeriods
          rows={detail.recent}
          target={counter.target}
          live={v.ringValue}
          liveTotal={settledTotal}
          allOrNothing={oneGo}
          onPressPast={canLogPast ? openPast : undefined}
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

      <View style={styles.links}>
        <Pressable style={({ pressed }) => [styles.link, targeted && styles.linkTight, pressed && styles.linkPressed]} onPress={() => router.push(`/counter/${counter.id}/history`)} accessibilityRole="button" accessibilityLabel="History">
          <Text style={styles.linkText}>History</Text>
        </Pressable>
        <Pressable style={({ pressed }) => [styles.link, targeted && styles.linkTight, pressed && styles.linkPressed]} onPress={() => router.push(`/counter/${counter.id}/statistics`)} accessibilityRole="button" accessibilityLabel="Statistics">
          <Text style={styles.linkText}>Statistics</Text>
        </Pressable>
        {targeted ? (
          // Rewards only play on a target crossing, so the entry point lives with targeted Counters.
          <Pressable
            style={({ pressed }) => [styles.link, styles.linkTight, styles.rewardLink, pressed && styles.linkPressed]}
            onPress={() => router.push(`/counter/${counter.id}/reward`)}
            accessibilityRole="button"
            accessibilityLabel={detail.reward ? 'Reward clip' : 'Add a reward clip'}
            accessibilityHint="A video or sound that plays when you reach your target"
            testID="reward-link"
          >
            <Icon name="gift" size={17} strokeWidth={2.2} />
            <Text style={styles.linkText}>{detail.reward ? 'Reward' : 'Add reward'}</Text>
            {detail.reward ? <View style={styles.rewardDot} /> : null}
          </Pressable>
        ) : null}
      </View>

      {ceremony.reward?.kind === 'audio' ? (
        <AudioReward uri={ceremony.reward.uri} name={ceremony.reward.name} durationMs={ceremony.reward.durationMs} onDone={ceremony.dismiss} reduceMotion={reduceMotion} />
      ) : null}

      {ceremony.active && !ceremony.reward ? (
        <Pressable style={styles.dismissCatcher} onPress={ceremony.dismiss} accessibilityRole="button" accessibilityLabel="Target reached. Dismiss celebration" />
      ) : null}

      <UndoBar ref={undoRef} onUndo={onUndo} topOffset={insets.top + 8 + HEADER_H + 4} />
      <Toast ref={toastRef} topInset={insets.top} />
      {targeted ? (
        <RewardNudge
          ref={nudgeRef}
          target={`${formatValue(counter.target!)}${counter.unit ? ` ${counter.unit}` : ''}${oneGo ? ' in one go' : ''}`}
          bottomInset={Math.max(insets.bottom, 16)}
          onAdd={() => router.push(`/counter/${counter.id}/reward`)}
        />
      ) : null}

      {past ? (
        <PastEntrySheet
          key={past.session}
          // The strip's row, refreshed: its total moves if History changed it meanwhile.
          period={detail.recent.find((r) => r.key === past.period.key) ?? past.period}
          counter={counter}
          today={today}
          busy={pastBusy}
          error={pastError}
          onCancel={() => setPast(null)}
          onSubmit={submitPast}
        />
      ) : null}

      {counter.mode === 'amount' ? (
        <AmountEntrySheet key={amountSession} visible={amountOpen} counter={counter} onCancel={() => setAmountOpen(false)} onSubmit={submitAmount} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.background, alignItems: 'center' },
  dimLayer: { ...StyleSheet.absoluteFill, backgroundColor: color.scrim, zIndex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', alignSelf: 'stretch', paddingHorizontal: space.sm, height: HEADER_H },
  headerTitle: { position: 'absolute', left: HEADER_SAFE, right: HEADER_SAFE, textAlign: 'center', color: color.textPrimary, fontSize: 17, fontWeight: '700' },
  inactive: { marginTop: space.xs, marginHorizontal: space.lg, paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: 12, backgroundColor: color.field },
  inactiveText: { color: color.textPrimary, fontSize: 14, fontWeight: '600', textAlign: 'center' },
  stage: { marginTop: 'auto', alignItems: 'center', justifyContent: 'center', overflow: 'visible', zIndex: 2 },
  flipper: { width: CARD_SIZE, height: CARD_SIZE, alignItems: 'center', justifyContent: 'center' },
  backPanel: { position: 'absolute', top: 0, left: 0, width: CARD_SIZE, height: CARD_SIZE, borderRadius: 40, backgroundColor: '#0B1410', backfaceVisibility: 'hidden' },
  card: { backfaceVisibility: 'hidden', alignItems: 'center', padding: CARD_PAD, borderRadius: 40, backgroundColor: color.card },
  cardVeil: { ...StyleSheet.absoluteFill, borderRadius: 40, backgroundColor: color.scrim },
  readout: { alignItems: 'center' },
  bigNumber: { color: TEXT_RAMP[0], fontSize: 78, fontWeight: '800', fontVariant: ['tabular-nums'], textAlign: 'center', width: RING_HOLE, padding: 0 },
  unit: { marginTop: -6, maxWidth: RING_HOLE, color: color.textSecondary, fontSize: 15, fontWeight: '600', letterSpacing: 0.6 },
  targetValue: { color: TEXT_RAMP[TEXT_RAMP.length - 1], fontSize: 26, fontWeight: '700', fontVariant: ['tabular-nums'], letterSpacing: 0.2 },
  oneGoFooter: { alignItems: 'center', marginTop: 6 },
  oneGoCaption: { marginTop: -3, color: color.textSecondary, fontSize: 11, fontWeight: '700', letterSpacing: 0.3 },
  bestCaption: { marginTop: 2, color: color.textSecondary, fontSize: 12, fontWeight: '600' },
  targetlessCaption: { color: color.textSecondary, fontSize: 15, fontWeight: '700' },
  lottieWrap: { position: 'absolute', top: -BURST_BLEED, left: -BURST_BLEED, right: -BURST_BLEED, bottom: -BURST_BLEED, alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  lottie: { width: BURST_SIZE, height: BURST_SIZE },
  message: { marginTop: 20, paddingHorizontal: 32, zIndex: 3 },
  buttonZone: { marginTop: -BUTTON_LIFT, marginBottom: BUTTON_LIFT, height: 200, width: 200, alignItems: 'center', justifyContent: 'center' },
  stripWrap: { marginTop: 'auto' },
  periodBar: { marginTop: 10, alignItems: 'center', gap: 2, paddingVertical: 4, paddingHorizontal: 12, minHeight: 44, justifyContent: 'center' },
  periodText: { color: color.textPrimary, fontSize: 13.5, fontWeight: '600' },
  periodDim: { color: color.textSecondary, fontSize: 12 },
  links: { flexDirection: 'row', gap: space.sm, marginTop: space.xs },
  link: { minHeight: 40, paddingHorizontal: space.lg, borderRadius: 999, backgroundColor: color.field, alignItems: 'center', justifyContent: 'center' },
  linkTight: { paddingHorizontal: space.md },
  linkPressed: { backgroundColor: color.surface },
  rewardLink: { flexDirection: 'row', gap: 6 },
  rewardDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: TEXT_RAMP[TEXT_RAMP.length - 1] },
  linkText: { color: color.accent, fontSize: 15, fontWeight: '700' },
  dismissCatcher: { ...StyleSheet.absoluteFill, zIndex: 4 },
});
