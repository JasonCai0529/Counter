import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { DashboardCounter } from '../../data/queries/readModels';
import { PERIOD_THIS } from '../../domain/period/format';
import { formatValue } from '../../shared/formatting/numbers';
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
  const { counter, currentTotal, fraction, targetReached } = item;
  const oneGo = counter.goal === 'single';
  const period = oneGo ? `${PERIOD_THIS[counter.period]}, in one go` : PERIOD_THIS[counter.period];
  const valueColor = fraction == null ? color.textPrimary : textRampAt(Math.min(1, fraction));
  const label = [
    counter.title,
    counter.target != null
      ? `${oneGo ? 'best attempt ' : ''}${formatValue(currentTotal)} of ${formatValue(counter.target)}${counter.unit ? ` ${counter.unit}` : ''}`
      : `${formatValue(currentTotal)}${counter.unit ? ` ${counter.unit}` : ''}`,
    period.toLowerCase(),
    targetReached ? 'target reached' : null,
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
        {counter.target != null ? (
          <MiniGauge fraction={fraction} solid={oneGo}>
            <Text
              style={[styles.value, { color: valueColor }]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {formatValue(currentTotal)}
            </Text>
            <Text style={styles.target} numberOfLines={1}>
              of {formatValue(counter.target)}
            </Text>
          </MiniGauge>
        ) : (
          <View style={styles.targetless}>
            <Text style={[styles.bigValue]} numberOfLines={1} adjustsFontSizeToFit>
              {formatValue(currentTotal)}
            </Text>
            <MiniBars values={item.recent.map((r) => r.total)} />
          </View>
        )}
      </View>
      <View style={styles.footer}>
        <View style={styles.metaCol}>
          {counter.unit ? (
            <Text style={styles.unitText} numberOfLines={1}>
              {counter.unit}
            </Text>
          ) : null}
          <Text style={styles.meta} numberOfLines={1}>
            {period}
          </Text>
        </View>
        {targetReached ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>Reached</Text>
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
});
