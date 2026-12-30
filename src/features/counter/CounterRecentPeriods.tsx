import { Pressable, View } from 'react-native';
import { Text } from '../../shared/components/Text';
import Animated, { interpolateColor, type SharedValue, useAnimatedProps } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import type { RecentPeriod } from '../../data/queries/readModels';
import { shortDate, stripLabels, windowRange } from '../../domain/period/format';
import { formatValue } from '../../shared/formatting/numbers';
import { createStyles, useTheme } from '../../shared/theme';

const R = 11;
const STROKE = 3;
const BOX = (R + STROKE) * 2;
const CIRC = 2 * Math.PI * R;
const DISC = R - STROKE / 2;
const DISC_OPACITY = 0.18;

function Ring({ fill, reached, neutral }: { fill: number; reached: boolean; neutral: boolean }) {
  const { color, progress } = useTheme();
  const p = Math.max(0, Math.min(1, fill));
  const tone = neutral ? progress.targetless : progress.at(p);
  return (
    <Svg width={BOX} height={BOX}>
      <Circle cx={BOX / 2} cy={BOX / 2} r={R} stroke={color.surface} strokeWidth={STROKE} fill="none" />
      {reached ? <Circle cx={BOX / 2} cy={BOX / 2} r={DISC} fill={tone} fillOpacity={DISC_OPACITY} /> : null}
      {p > 0 ? (
        <Circle
          cx={BOX / 2}
          cy={BOX / 2}
          r={R}
          stroke={tone}
          strokeWidth={STROKE}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${CIRC} ${CIRC}`}
          strokeDashoffset={CIRC * (1 - p)}
          transform={`rotate(-90 ${BOX / 2} ${BOX / 2})`}
        />
      ) : null}
    </Svg>
  );
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * The current period, driven by the gauge's own count — it fills as you tap
 * without a database call or a React render on the press path (protected).
 * `live` must change per tap, not per frame: SVG props can't take
 * Reanimated's synchronous path, so each change is a full layout pass.
 */
function LiveRing({ live, denom, markReached, neutral }: { live: SharedValue<number>; denom: number; markReached: boolean; neutral: boolean }) {
  const { color, progress } = useTheme();
  // rampAt is plain JS and would crash in a worklet; interpolateColor walks the same ramp.
  const arc = useAnimatedProps(() => {
    const p = Math.max(0, Math.min(1, live.value / denom));
    return {
      strokeDashoffset: CIRC * (1 - p),
      stroke: neutral ? progress.targetless : interpolateColor(p, progress.stops, progress.ramp),
    };
  });
  const disc = useAnimatedProps(() => {
    const p = live.value / denom;
    return {
      fillOpacity: markReached && p >= 1 ? DISC_OPACITY : 0,
      fill: interpolateColor(Math.min(1, Math.max(0, p)), progress.stops, progress.ramp),
    };
  });
  return (
    <Svg width={BOX} height={BOX}>
      <Circle cx={BOX / 2} cy={BOX / 2} r={R} stroke={color.surface} strokeWidth={STROKE} fill="none" />
      <AnimatedCircle cx={BOX / 2} cy={BOX / 2} r={DISC} animatedProps={disc} />
      <AnimatedCircle
        cx={BOX / 2}
        cy={BOX / 2}
        r={R}
        strokeWidth={STROKE}
        strokeLinecap="round"
        fill="none"
        strokeDasharray={`${CIRC} ${CIRC}`}
        animatedProps={arc}
        transform={`rotate(-90 ${BOX / 2} ${BOX / 2})`}
      />
    </Svg>
  );
}

/**
 * Mini rings for fast temporal context (docs/03). With a target a full ring
 * means the target was met. Without one, rings are scaled against the best
 * period on show in a neutral tone — relative evidence, not a percentage.
 */
export function CounterRecentPeriods({
  rows,
  target,
  live,
  liveTotal,
  allOrNothing = false,
  onPressPast,
  format = formatValue,
  check = false,
}: {
  rows: RecentPeriod[];
  target: number | null;
  live: SharedValue<number>;
  liveTotal: number;
  /** In-one-go: a period's ring is empty or full, never part-way. */
  allOrNothing?: boolean;
  /** Earlier rings open that period's page (D-048); absent = display only. */
  onPressPast?: (row: RecentPeriod) => void;
  /** How totals are spoken (durations for a timer). */
  format?: (n: number) => string;
  /** Done or not (D-041): a period reads "done", never "1 of 1". */
  check?: boolean;
}) {
  const styles = useStyles();
  if (rows.length === 0) return null;
  const targeted = target != null && target > 0;
  const denom = targeted ? target : Math.max(1, liveTotal, ...rows.map((r) => r.total));
  return (
    <View style={styles.row} accessibilityRole="summary" accessibilityLabel="Recent periods">
      {rows.map((r) => {
        const [top, bottom] = stripLabels(r.window);
        // The current ring is live; its query total can lag behind taps.
        const total = r.isCurrent ? liveTotal : r.total;
        const when = r.window.period === 'daily' || r.window.end == null ? shortDate(r.window.start) : windowRange(r.window);
        const label = check
          ? `${r.isCurrent ? 'Current, ' : ''}${when}: ${total >= 1 ? 'done' : 'not done'}`
          : `${r.isCurrent ? 'Current, ' : ''}${when}: ${allOrNothing ? 'best attempt ' : ''}${format(total)}${targeted ? ` of ${format(target)}` : ''}${targeted && total >= target ? ', target reached' : ''}`;
        const fill = allOrNothing ? (r.total >= denom ? 1 : 0) : r.total / denom;
        return (
          <Pressable
            key={r.key}
            style={({ pressed }) => [styles.cell, pressed && styles.cellPressed]}
            disabled={r.isCurrent || !onPressPast}
            onPress={() => onPressPast?.(r)}
            hitSlop={{ top: 8, bottom: 8, left: 5, right: 5 }}
            accessible
            accessibilityRole={!r.isCurrent && onPressPast ? 'button' : undefined}
            accessibilityLabel={label}
            accessibilityHint={!r.isCurrent && onPressPast ? 'Opens this period' : undefined}
            testID={`period-${r.key}`}
          >
            {r.isCurrent ? (
              <LiveRing live={live} denom={denom} markReached={targeted} neutral={!targeted} />
            ) : (
              <Ring fill={fill} reached={targeted && r.total >= denom} neutral={!targeted} />
            )}
            <Text style={[styles.label, r.isCurrent && styles.labelNow]}>{top}</Text>
            <Text style={[styles.sub, r.isCurrent && styles.subNow]}>{bottom}</Text>
            {r.isCurrent ? <View style={styles.nowDot} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = createStyles(({ color }) => ({
  row: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  cell: { alignItems: 'center', minWidth: 30, borderRadius: 10 },
  cellPressed: { opacity: 0.5 },
  label: { color: color.textSecondary, fontSize: 10.5, fontWeight: '600', marginTop: 4 },
  labelNow: { color: color.textPrimary, fontWeight: '800' },
  sub: { color: color.textSecondary, fontSize: 9.5, fontWeight: '600', fontVariant: ['tabular-nums'], opacity: 0.75, marginTop: 1 },
  subNow: { color: color.textPrimary, opacity: 1 },
  nowDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: color.textPrimary, marginTop: 3 },
}));
