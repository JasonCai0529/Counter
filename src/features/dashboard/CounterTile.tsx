import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../shared/components/Text';

import type { DashboardCounter } from '../../data/queries/readModels';
import { startOfLocalDate } from '../../domain/period/calendarDate';
import { PERIOD_THIS } from '../../domain/period/format';
import { progressFraction } from '../../domain/progress/rules';
import { liveMinutes } from '../../domain/timer/session';
import { formatStopwatch } from '../../shared/formatting/duration';
import { Icon } from '../../shared/components';
import { amountOfTarget, doneText, numberFormat } from '../../shared/formatting/measure';
import { formatValue } from '../../shared/formatting/numbers';
import { useTicker } from '../../shared/hooks/useTicker';
import { color, radius, space, textRampAt, type } from '../../shared/theme';
import { MiniBars, MiniGauge } from './MiniGauge';

/**
 * A Counter card as a small instrument (design plan): title, current value in
 * the gauge, target in the mouth, unit and period context beneath.
 */
export function CounterTile({
  item,
  onPress,
  onLongPress,
}: {
  item: DashboardCounter;
  onPress: () => void;
  /** Touch and hold: straight into Edit order. */
  onLongPress?: () => void;
}) {
  const { counter } = item;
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
  const valueColor = fraction == null ? color.textPrimary : textRampAt(Math.min(1, fraction));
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

  return (
    <Pressable
      testID={`counter-tile-${counter.id}`}
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={400}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Opens this Counter"
      style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
    >
      <Text style={styles.title} numberOfLines={2}>
        {counter.title}
      </Text>
      <View style={styles.gaugeRow}>
        {check ? (
          <MiniGauge fraction={fraction} solid>
            {targetReached ? (
              <Icon name="check" size={34} tint={textRampAt(1)} strokeWidth={2.8} />
            ) : (
              <Text style={styles.todo} numberOfLines={1}>
                To do
              </Text>
            )}
          </MiniGauge>
        ) : counter.target != null ? (
          <MiniGauge fraction={fraction} solid={oneGo}>
            <Text
              style={[styles.value, { color: valueColor }]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {fmt(currentTotal)}
            </Text>
            <Text style={styles.target} numberOfLines={1}>
              of {fmt(counter.target)}
            </Text>
          </MiniGauge>
        ) : (
          <View style={styles.targetless}>
            <Text style={[styles.bigValue]} numberOfLines={1} adjustsFontSizeToFit>
              {fmt(currentTotal)}
            </Text>
            <MiniBars values={item.recent.map((r) => r.total)} />
          </View>
        )}
      </View>
      <View style={styles.footer}>
        <View style={styles.metaCol}>
          {counter.unit && !timed ? (
            <Text style={styles.unitText} numberOfLines={1}>
              {counter.unit}
            </Text>
          ) : null}
          <Text style={styles.meta} numberOfLines={1}>
            {period}
          </Text>
        </View>
        {since != null ? (
          <View style={styles.running} testID={`tile-timer-${counter.id}`}>
            <View style={styles.runningDot} />
            <Text style={styles.runningText}>{formatStopwatch((now - since) / 1000)}</Text>
          </View>
        ) : targetReached ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{check ? 'Done' : 'Reached'}</Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    minHeight: 196,
    backgroundColor: color.card,
    borderRadius: radius.card,
    padding: space.md,
    gap: space.xs,
  },
  pressed: { backgroundColor: '#E6EDE6' },
  title: { ...type.counterTitle, minHeight: 22 },
  gaugeRow: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  todo: { ...type.caption, color: color.textSecondary, fontSize: 14, fontWeight: '700' },
  value: {
    fontSize: 26,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    maxWidth: 64,
    textAlign: 'center',
  },
  target: {
    fontSize: 11,
    fontWeight: '700',
    color: color.textSecondary,
    fontVariant: ['tabular-nums'],
    marginTop: -2,
  },
  targetless: { alignItems: 'center', gap: space.xs },
  bigValue: { ...type.tileNumber, fontSize: 38, color: color.textPrimary, maxWidth: 130 },
  footer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: space.xs,
  },
  metaCol: { flexShrink: 1 },
  unitText: { fontSize: 13, fontWeight: '700', color: color.textPrimary },
  meta: { ...type.caption, fontWeight: '500', flexShrink: 1 },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: '#E3ECF8',
  },
  badgeText: { fontSize: 11, fontWeight: '800', color: '#3E5FAF' },
  running: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: color.accent,
  },
  runningDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: color.onAccent },
  runningText: {
    fontSize: 11,
    fontWeight: '800',
    color: color.onAccent,
    fontVariant: ['tabular-nums'],
  },
});
