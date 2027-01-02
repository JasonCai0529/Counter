import { View } from 'react-native';
import { Text } from '../../shared/components/Text';

import type { DashboardCounter } from '../../data/queries/readModels';
import { startOfLocalDate } from '../../domain/period/calendarDate';
import { PERIOD_THIS } from '../../domain/period/format';
import { progressFraction } from '../../domain/progress/rules';
import { liveMinutes } from '../../domain/timer/session';
import { formatStopwatch } from '../../shared/formatting/duration';
import { Icon, ScalePressable, MiniBars, MiniGauge } from '../../shared/components';
import { amountOfTarget, doneText, numberFormat } from '../../shared/formatting/measure';
import { formatValue } from '../../shared/formatting/numbers';
import { useTicker } from '../../shared/hooks/useTicker';
import { createStyles, FONT, radius, space, useTheme } from '../../shared/theme';
import { useIntroRevealed } from '../intro/introGate';

/**
 * A Counter on the Dashboard: its gauge with today's number inside, then the
 * title, "14 of 20 reps" and where it stands ("6 more today"). The first
 * Counter is the hero, full width with the words beside a larger gauge.
 */
export function CounterTile({
  item,
  onPress,
  hero = false,
  sweep = false,
  accessibilityActions,
  onAccessibilityAction,
}: {
  item: DashboardCounter;
  onPress: () => void;
  /** The first Counter: full width, a larger gauge, the words beside it. */
  hero?: boolean;
  /** Play the Dashboard's entrance on this tile's gauge. */
  sweep?: boolean;
  /** VoiceOver actions, such as moving the tile in the Dashboard's order. */
  accessibilityActions?: readonly { name: string; label: string }[];
  onAccessibilityAction?: (name: string) => void;
}) {
  const styles = useStyles();
  const { color, progress } = useTheme();
  const { counter } = item;
  const revealed = useIntroRevealed();
  const oneGo = counter.goal === 'single';
  const timed = counter.measure === 'time';
  /** Done or not (D-041): a check in the gauge, never "1 of 1". */
  const check = counter.measure === 'check';
  // A running timer's tile keeps time: its total and gauge move every second.
  const since = timed ? counter.timerStartedAt : null;
  const now = useTicker(since != null);
  const live = since != null ? liveMinutes(since, now, startOfLocalDate(item.window.start)) : 0;
  const currentTotal = oneGo ? Math.max(item.currentTotal, live) : item.currentTotal + live;
  const fraction =
    since != null ? progressFraction(currentTotal, counter.target, counter.goal) : item.fraction;
  const targetReached = counter.target != null && currentTotal >= counter.target;
  const fmt = numberFormat(counter);
  const period = oneGo
    ? `${PERIOD_THIS[counter.period]}, ${timed ? 'in one sitting' : 'in one go'}`
    : check && counter.period === 'lifetime'
      ? 'One time'
      : PERIOD_THIS[counter.period];
  const valueColor = fraction == null ? color.textPrimary : progress.textAt(Math.min(1, fraction));
  const unit = timed ? '' : counter.unit;
  const label = [
    counter.title,
    check
      ? doneText(currentTotal)
      : timed
        ? `${oneGo ? 'longest session ' : ''}${amountOfTarget(counter, currentTotal)}`
        : counter.target != null
          ? `${oneGo ? 'best attempt ' : ''}${formatValue(currentTotal)} of ${formatValue(counter.target)}${counter.unit ? ` ${counter.unit}` : ''}`
          : `${formatValue(currentTotal)}${counter.unit ? ` ${counter.unit}` : ''}`,
    period.toLowerCase(),
    targetReached && !check ? 'target reached' : null,
    since != null ? 'timer running' : null,
  ]
    .filter(Boolean)
    .join(', ');

  /** "14 of 20" (then the unit, lighter), "Done", or the bare total. */
  const amount = check
    ? doneText(currentTotal)
    : counter.target != null
      ? `${oneGo ? (timed ? 'longest ' : 'best ') : ''}${fmt(currentTotal)} of ${fmt(counter.target)}`
      : fmt(currentTotal);
  /** Where it stands in its period: "6 more today", "Reached this week", "All time". */
  const remaining =
    counter.target != null && !check && !oneGo && !targetReached
      ? `${fmt(counter.target - currentTotal)} more`
      : null;
  const periodWord = counter.period === 'lifetime' ? '' : PERIOD_THIS[counter.period].toLowerCase();
  const standing = remaining
    ? `${remaining}${periodWord ? ` ${periodWord}` : ''}`
    : targetReached
      ? `${check ? 'Done' : 'Reached'}${periodWord ? ` ${periodWord}` : ''}`
      : period;

  const gaugeSize = hero ? 104 : 64;
  const gauge = check ? (
    <MiniGauge size={gaugeSize} fraction={fraction} solid sweepIn={sweep} hold={!revealed}>
      {targetReached ? (
        <Icon name="check" size={hero ? 38 : 26} tint={progress.textAt(1)} strokeWidth={2.8} />
      ) : (
        <Text style={styles.todo} numberOfLines={1}>
          To do
        </Text>
      )}
    </MiniGauge>
  ) : counter.target != null ? (
    <MiniGauge size={gaugeSize} fraction={fraction} solid={oneGo} sweepIn={sweep} hold={!revealed}>
      <Text
        style={[hero ? styles.heroValue : styles.value, { color: valueColor }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.5}
      >
        {fmt(currentTotal)}
      </Text>
    </MiniGauge>
  ) : (
    // No target: no gauge to fill (never a made-up percentage). The total and
    // its recent periods stand in, in the same footprint.
    <View style={[styles.targetless, { width: hero ? 104 : undefined, minHeight: gaugeSize }]}>
      <Text
        style={[hero ? styles.heroValue : styles.bigValue, { color: color.textPrimary }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.5}
      >
        {fmt(currentTotal)}
      </Text>
      <MiniBars values={item.recent.map((r) => r.total)} width={hero ? 92 : 72} height={18} />
    </View>
  );

  const chip =
    since != null ? (
      <View style={styles.running} testID={`tile-timer-${counter.id}`}>
        <View style={styles.runningDot} />
        <Text style={styles.runningText}>{formatStopwatch((now - since) / 1000)}</Text>
      </View>
    ) : null;

  const words = (
    <View style={hero ? styles.heroWords : styles.words}>
      <Text style={hero ? styles.heroTitle : styles.title} numberOfLines={2}>
        {counter.title}
      </Text>
      <Text style={styles.amountLine} numberOfLines={1}>
        <Text style={styles.amount}>{amount}</Text>
        {unit && !check ? <Text style={styles.unit}>{`\u2009 ${unit}`}</Text> : null}
      </Text>
      <Text style={[styles.standing, targetReached && styles.standingDone]} numberOfLines={1}>
        {standing}
      </Text>
    </View>
  );

  return (
    <ScalePressable
      testID={`counter-tile-${counter.id}`}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Opens this Counter"
      accessibilityActions={accessibilityActions}
      onAccessibilityAction={
        onAccessibilityAction ? (e) => onAccessibilityAction(e.nativeEvent.actionName) : undefined
      }
      style={hero ? styles.hero : styles.tile}
    >
      {hero ? (
        <>
          {gauge}
          {words}
          {chip ? <View style={styles.heroChip}>{chip}</View> : null}
        </>
      ) : (
        <>
          <View style={styles.tileTop}>
            {gauge}
            {chip}
          </View>
          {words}
        </>
      )}
    </ScalePressable>
  );
}

const useStyles = createStyles(({ color, type }) => ({
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    backgroundColor: color.white,
    borderRadius: 26,
    paddingVertical: space.lg,
    paddingHorizontal: space.lg,
  },
  heroWords: { flex: 1, minWidth: 0, gap: 3 },
  heroTitle: { ...type.sectionTitle, lineHeight: 25 },
  heroValue: {
    fontFamily: FONT.display,
    fontSize: 36,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    maxWidth: 76,
    textAlign: 'center',
  },
  heroChip: { position: 'absolute', top: space.md, right: space.md },
  tile: {
    flex: 1,
    backgroundColor: color.white,
    borderRadius: radius.card,
    padding: space.md,
    gap: space.sm,
  },
  tileTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  // Fixed line heights: a name in Chinese or Japanese falls back to a system
  // font with taller lines, and would sit lower than its neighbour's.
  words: { gap: 2 },
  title: { ...type.counterTitle, lineHeight: 22 },
  value: {
    fontFamily: FONT.display,
    fontSize: 20,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    maxWidth: 44,
    textAlign: 'center',
  },
  todo: { fontSize: 11, fontWeight: '700', color: color.textSecondary },
  targetless: { justifyContent: 'center', gap: 6 },
  bigValue: { ...type.tileNumber, fontSize: 30, maxWidth: 120 },
  amountLine: { fontVariant: ['tabular-nums'], lineHeight: 20 },
  amount: { fontSize: 15, lineHeight: 20, fontWeight: '700', color: color.textPrimary },
  unit: { fontSize: 14, lineHeight: 20, fontWeight: '500', color: color.textSecondary },
  standing: { ...type.caption, lineHeight: 18 },
  standingDone: { color: color.accent, fontWeight: '700' },
  running: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: color.accent,
  },
  runningDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: color.onAccent },
  runningText: {
    fontSize: 11,
    fontWeight: '800',
    color: color.onAccent,
    fontVariant: ['tabular-nums'],
  },
}));
