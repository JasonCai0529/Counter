import { useEffect } from 'react';
import { type StyleProp, type TextStyle, View } from 'react-native';
import { Text } from '../../../shared/components/Text';
import Animated, { type AnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { liveMinutes } from '../../../domain/timer/session';
import { formatDuration, formatDurationWorklet, formatStopwatch } from '../../../shared/formatting/duration';
import { useTicker } from '../../../shared/hooks/useTicker';
import { createStyles, FONT } from '../../../shared/theme';
import { AnimatedProgressNumber } from '../interaction/AnimatedProgressNumber';
import { RING_HOLE } from '../interaction/CounterProgressRing';

type Props = {
  /** Running session start, or null when stopped. */
  runningSince: number | null;
  /** The current period's first instant: time before it belongs to earlier periods. */
  windowStartMs: number;
  /** Committed time in the period (the controller's tally), in minutes. */
  base: () => number;
  /** In one sitting: the period's measure is its longest session. */
  oneSitting: boolean;
  target: number | null;
  /** The controller's number and arc. */
  displayed: SharedValue<number>;
  ringTarget: SharedValue<number>;
  initial: number;
  periodWord: string;
  /** The number wears the arc's colour, as on every Counter. */
  numberStyle?: StyleProp<AnimatedStyle<TextStyle>>;
};

/**
 * Inside a timer's ring (D-039). Stopped: the period's time, from the
 * controller's own number (so the ceremony can count it up). Running: the
 * session as a stopwatch, the period's time beneath, and the arc fed the
 * live total each second — the integrator glides it, so it fills smoothly.
 * Only this component re-renders per tick, never the Counter screen.
 */
export function TimerReadout({ runningSince, windowStartMs, base, oneSitting, target, displayed, ringTarget, initial, periodWord, numberStyle }: Props) {
  const styles = useStyles();
  const running = runningSince != null;
  const now = useTicker(running);
  const session = running ? liveMinutes(runningSince, now, runningSince) : 0;
  const inPeriod = running ? liveMinutes(runningSince, now, windowStartMs) : 0;
  const committed = base();
  const total = oneSitting ? Math.max(committed, inPeriod) : committed + inPeriod;

  useEffect(() => {
    if (!running) return;
    // One-go arcs stay empty until a single session gets there (as on Add).
    ringTarget.set(oneSitting && target != null && total < target ? 0 : total);
  }, [oneSitting, ringTarget, running, target, total]);

  if (!running) {
    return <AnimatedProgressNumber value={displayed} initial={initial} format={formatDurationWorklet} style={[styles.big, styles.idle, numberStyle]} />;
  }
  const clock = formatStopwatch(session * 60);
  return (
    <View style={styles.wrap}>
      <Animated.Text style={[styles.big, clock.length > 5 && styles.bigLong, numberStyle]} allowFontScaling={false} numberOfLines={1} testID="timer-clock">
        {clock}
      </Animated.Text>
      <Text style={styles.caption} numberOfLines={1}>
        {formatDuration(total)} {periodWord}
      </Text>
    </View>
  );
}

const useStyles = createStyles(({ color }) => ({
  wrap: { alignItems: 'center' },
  big: { fontFamily: FONT.display, color: color.textPrimary, fontSize: 60, fontWeight: '800', fontVariant: ['tabular-nums'], textAlign: 'center', width: RING_HOLE, padding: 0 },
  bigLong: { fontSize: 50 },
  idle: { fontSize: 52 },
  caption: { marginTop: -2, color: color.textSecondary, fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
}));
