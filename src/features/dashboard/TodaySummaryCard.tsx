import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../shared/components/Text';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import type { DashboardReadModel } from '../../data/queries/readModels';
import {
  color,
  FONT,
  PROGRESS_TRACK,
  radius,
  rampAt,
  space,
  TARGETLESS_FILL,
  type,
} from '../../shared/theme';
import { summarySentence } from './summary';

type Props = {
  summary: DashboardReadModel['summary'];
  counters: DashboardReadModel['counters'];
};

/**
 * How today is going across Counters, using only numbers that share meaning
 * (docs/03): how many moved, how many entries, how many targets are met. One
 * bead per Counter, in tile order, takes that Counter's progress color once
 * it moves today — the day filling in, never a fake grand total.
 */
export function TodaySummaryCard({ summary: s, counters }: Props) {
  const all = s.progressedToday === s.activeCount;
  const label =
    s.activeCount === 1
      ? 'Counter moved today'
      : all
        ? 'Every Counter moved today'
        : 'Counters moved today';
  return (
    <View
      testID="today-summary"
      style={styles.card}
      accessible
      accessibilityRole="summary"
      accessibilityLabel={summarySentence(s)}
    >
      <View style={styles.top}>
        <View style={styles.hero}>
          <Text style={styles.heroLine} numberOfLines={1}>
            <Text style={[styles.heroNumber, all && styles.heroAll]}>{s.progressedToday}</Text>
            <Text style={styles.heroOf}>{` of ${s.activeCount}`}</Text>
          </Text>
          <Text style={styles.label} numberOfLines={1}>
            {label}
          </Text>
        </View>
        <View style={styles.stats}>
          <Stat value={String(s.entriesToday)} label={s.entriesToday === 1 ? 'entry' : 'entries'} />
          {/* Only once one is met: an unmet target is not a score to lose. */}
          {s.targetsReached > 0 ? (
            <>
              <View style={styles.divider} />
              <Stat
                value={`${s.targetsReached}/${s.targetedCount}`}
                label={s.targetedCount === 1 ? 'target met' : 'targets met'}
                strong={s.targetsReached === s.targetedCount}
              />
            </>
          ) : null}
        </View>
      </View>
      <View style={styles.beads}>
        {counters.map((c) => (
          <Bead
            key={c.counter.id}
            moved={c.todayTotal > 0}
            fill={c.fraction == null ? TARGETLESS_FILL : rampAt(Math.min(1, c.fraction))}
          />
        ))}
      </View>
    </View>
  );
}

function Stat({ value, label, strong }: { value: string; label: string; strong?: boolean }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, strong && styles.heroAll]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

/**
 * Fills from the left when its Counter first moves today. At rest (first
 * render, or coming back to an already-moved Counter) it is simply full.
 */
function Bead({ moved, fill }: { moved: boolean; fill: string }) {
  const grown = useSharedValue(moved ? 1 : 0);
  useEffect(() => {
    grown.set(withTiming(moved ? 1 : 0, { duration: moved ? 520 : 240 }));
  }, [moved, grown]);
  const fillStyle = useAnimatedStyle(() => ({ width: `${grown.get() * 100}%` }));
  return (
    <View style={styles.bead}>
      <Animated.View style={[styles.beadFill, { backgroundColor: fill }, fillStyle]} />
    </View>
  );
}

const BEAD = 8;

const styles = StyleSheet.create({
  card: {
    backgroundColor: color.card,
    borderRadius: radius.card,
    paddingHorizontal: space.md,
    paddingTop: space.sm,
    paddingBottom: space.md,
    gap: space.sm,
  },
  top: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
  hero: { flex: 1, minWidth: 0 },
  heroLine: { fontVariant: ['tabular-nums'] },
  heroNumber: { ...type.tileNumber, fontSize: 34, color: color.textPrimary },
  heroAll: { color: color.accent },
  heroOf: { fontSize: 20, fontWeight: '700', color: color.textSecondary },
  label: { ...type.caption, marginTop: -2 },
  stats: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, paddingBottom: 1 },
  stat: { alignItems: 'flex-end' },
  statValue: {
    fontFamily: FONT.display,
    fontSize: 20,
    fontWeight: '800',
    color: color.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  statLabel: { ...type.caption, fontWeight: '500' },
  divider: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', backgroundColor: color.border },
  beads: { flexDirection: 'row', gap: space.xxs },
  bead: {
    flex: 1,
    height: BEAD,
    borderRadius: BEAD / 2,
    backgroundColor: PROGRESS_TRACK,
    overflow: 'hidden',
  },
  beadFill: { height: '100%', borderRadius: BEAD / 2 },
});
