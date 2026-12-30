import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../../shared/components/Text';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { createStyles, FONT, useTheme } from '../../../shared/theme';
import { CounterParticles } from '../../counter/interaction/CounterParticles';
import { CounterProgressRing } from '../../counter/interaction/CounterProgressRing';

const TARGET = 50;
const FROM = 38;
const STEP_MS = 240;
const HOLD_MS = 2600;
const REST_MS = 900;

/**
 * Onboarding page 1: the real gauge climbs to its target one tap at a time,
 * then plays a miniature CEREMONY (ring swell, halo, burst, message) and
 * drains back to loop. JS only schedules steps; every frame runs on the UI
 * thread. Runs only while its page is visible.
 */
export function TargetDemo({ active, reduceMotion }: { active: boolean; reduceMotion: boolean }) {
  const styles = useStyles();
  const { color, progress: ramps } = useTheme();
  const [stepCount, setCount] = useState(FROM);
  const [stepReached, setReached] = useState(false);
  // Reduce Motion shows the finished state, still.
  const count = reduceMotion ? TARGET : stepCount;
  const reached = reduceMotion || stepReached;
  const progress = useSharedValue((reduceMotion ? TARGET : FROM) / TARGET);
  const pulse = useSharedValue(1);
  const halo = useSharedValue(0);
  const burst = useSharedValue(0);
  const message = useSharedValue(reduceMotion ? 1 : 0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    const clear = () => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
    };
    if (!active || reduceMotion) {
      clear();
      if (reduceMotion) {
        progress.value = 1;
        message.value = 1;
      }
      return clear;
    }
    const at = (ms: number, fn: () => void) => timers.current.push(setTimeout(fn, ms));

    const run = () => {
      clear();
      setReached(false);
      setCount(FROM);
      message.value = withTiming(0, { duration: 200 });
      progress.value = withTiming(FROM / TARGET, {
        duration: 600,
        easing: Easing.inOut(Easing.cubic),
      });
      let t = 700;
      for (let n = FROM + 1; n <= TARGET; n++) {
        const value = n;
        at(t, () => {
          setCount(value);
          progress.value = withTiming(value / TARGET, {
            duration: 220,
            easing: Easing.out(Easing.cubic),
          });
          pulse.value = withSequence(
            withTiming(1.025, { duration: 70 }),
            withSpring(1, { damping: 14, stiffness: 320 }),
          );
        });
        t += STEP_MS;
      }
      // The crossing: one swell, one halo, one burst, then the words.
      at(t + 120, () => {
        setReached(true);
        pulse.value = withSequence(
          withTiming(1.09, { duration: 160, easing: Easing.out(Easing.quad) }),
          withSpring(1, { damping: 9, stiffness: 180 }),
        );
        halo.value = 0;
        halo.value = withTiming(1, { duration: 1300, easing: Easing.out(Easing.cubic) });
        burst.value = 0;
        burst.value = withTiming(1, { duration: 1100, easing: Easing.out(Easing.quad) });
        message.value = withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) });
      });
      at(t + 120 + HOLD_MS, run);
    };
    at(REST_MS / 3, run);
    return clear;
  }, [active, reduceMotion, progress, pulse, halo, burst, message]);

  const haloStyle = useAnimatedStyle(() => ({
    opacity: halo.value <= 0 || halo.value >= 1 ? 0 : 0.32 * (1 - halo.value),
    transform: [{ scale: 0.7 + 0.55 * halo.value }],
  }));
  const ofStyle = useAnimatedStyle(() => ({
    opacity: 1 - message.value,
    transform: [{ translateY: -6 * message.value }],
  }));
  const reachedStyle = useAnimatedStyle(() => ({
    opacity: message.value,
    transform: [{ translateY: 8 * (1 - message.value) }, { scale: 0.92 + 0.08 * message.value }],
  }));

  return (
    <View
      style={styles.host}
      accessible
      accessibilityLabel="A Counter's gauge filling up to its target of 50, then celebrating."
    >
      <Animated.View style={[styles.halo, haloStyle]} pointerEvents="none" />
      <View style={styles.burst} pointerEvents="none">
        <CounterParticles progress={burst} />
      </View>
      <CounterProgressRing progress={progress} pulse={pulse} tickColor={color.background}>
        <Text style={[styles.number, { color: ramps.textAt(count / TARGET) }]}>{count}</Text>
        <View style={styles.subSlot}>
          <Animated.Text style={[styles.of, ofStyle]}>of {TARGET}</Animated.Text>
          <Animated.Text style={[styles.reached, reachedStyle]}>
            {reached ? 'Target reached' : ' '}
          </Animated.Text>
        </View>
      </CounterProgressRing>
    </View>
  );
}

const useStyles = createStyles(({ color, progress }) => ({
  host: { alignItems: 'center', justifyContent: 'center', transform: [{ scale: 0.88 }] },
  halo: {
    position: 'absolute',
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: progress.ramp[5],
  },
  burst: { ...StyleSheet.absoluteFill, top: -20 },
  number: { fontSize: 64, fontWeight: '800', fontVariant: ['tabular-nums'], lineHeight: 72 },
  subSlot: { height: 24, alignSelf: 'stretch', alignItems: 'center' },
  of: {
    fontFamily: FONT.display,
    position: 'absolute',
    fontSize: 17,
    fontWeight: '700',
    color: color.textSecondary,
  },
  reached: {
    fontFamily: FONT.display,
    position: 'absolute',
    fontSize: 17,
    fontWeight: '700',
    color: color.accent,
  },
}));
