import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../../shared/components/Text';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { haptics } from '../../../platform/haptics/haptics';
import { createStyles, FONT, useTheme, withAlpha } from '../../../shared/theme';
import { CounterAddButton } from '../../counter/interaction/CounterAddButton';
import { CounterParticles } from '../../counter/interaction/CounterParticles';

const FILL_AT = 10;
const GHOST_EVERY_MS = 1700;
const GHOST_LIMIT = 6;

/**
 * Onboarding page 3: the real Add button. Until the person taps it, a ghost
 * fingertip demonstrates presses (same press, MICRO burst and count as a
 * real tap, but silent — haptics belong to the person's own taps).
 */
export function TapDemo({ active, reduceMotion }: { active: boolean; reduceMotion: boolean }) {
  const styles = useStyles();
  const { color, progress: ramps } = useTheme();
  const [count, setCount] = useState(0);
  const [mine, setMine] = useState(false);
  const press = useSharedValue(0);
  const progress = useSharedValue(0);
  const burst = useSharedValue(0);
  const finger = useSharedValue(0);
  const countPop = useSharedValue(1);
  const ghostTaps = useRef(0);
  const countRef = useRef(0);
  const mineRef = useRef(false);

  const show = useCallback((next: number, byPerson: boolean) => {
    countRef.current = next;
    mineRef.current = byPerson;
    setCount(next);
    setMine(byPerson);
  }, []);

  const land = useCallback(
    (next: number) => {
      progress.value = withTiming(Math.min(1, next / FILL_AT), { duration: 220 });
      burst.value = 0;
      burst.value = withTiming(1, { duration: 720, easing: Easing.out(Easing.quad) });
      countPop.value = withSequence(
        withTiming(1.12, { duration: 70 }),
        withSpring(1, { damping: 12, stiffness: 300 }),
      );
    },
    [progress, burst, countPop],
  );

  useEffect(() => {
    if (!active || reduceMotion) {
      cancelAnimation(finger);
      finger.value = 0;
      return;
    }
    const pending: ReturnType<typeof setTimeout>[] = [];
    const id = setInterval(() => {
      // Once the person has tapped, the demonstration is over.
      if (mineRef.current) return;
      // The ghost counts in its own short loop.
      if (ghostTaps.current >= GHOST_LIMIT) {
        ghostTaps.current = 0;
        show(0, false);
        progress.value = withTiming(0, { duration: 500 });
        return;
      }
      // finger: 0 hidden → 1 hovering → 2 pressed → back to 0.
      finger.value = withSequence(
        withTiming(1, { duration: 360, easing: Easing.out(Easing.cubic) }),
        withTiming(2, { duration: 90, easing: Easing.in(Easing.quad) }),
        withDelay(110, withTiming(1, { duration: 140 })),
        withTiming(0, { duration: 380, easing: Easing.in(Easing.cubic) }),
      );
      pending.push(
        setTimeout(() => {
          press.value = withTiming(1, { duration: 60, easing: Easing.out(Easing.quad) });
          ghostTaps.current += 1;
          const next = countRef.current + 1;
          show(next, false);
          land(next);
        }, 440),
        setTimeout(() => {
          press.value = withSpring(0, { damping: 16, stiffness: 340, mass: 0.65 });
        }, 560),
      );
    }, GHOST_EVERY_MS);
    return () => {
      clearInterval(id);
      pending.forEach(clearTimeout);
    };
  }, [active, reduceMotion, finger, press, progress, land, show]);

  const personTap = () => {
    ghostTaps.current = 0;
    // The first real tap starts the person's own count from 1.
    const next = mineRef.current ? countRef.current + 1 : 1;
    show(next, true);
    land(next);
  };

  const onPressIn = () => {
    cancelAnimation(finger);
    finger.value = withTiming(0, { duration: 120 });
    haptics.progressPress();
    press.value = withTiming(1, { duration: 60, easing: Easing.out(Easing.quad) });
    personTap();
  };

  const fingerStyle = useAnimatedStyle(() => {
    const f = finger.value;
    const hover = f < 1 ? f : 1;
    const down = f > 1 ? f - 1 : 0;
    return {
      opacity: hover * 0.9,
      transform: [
        { translateX: 34 * (1 - hover) },
        { translateY: 46 * (1 - hover) + 8 * down },
        { scale: 1.15 - 0.15 * hover - 0.12 * down },
      ],
    };
  });
  const rippleStyle = useAnimatedStyle(() => {
    const down = finger.value > 1 ? finger.value - 1 : 0;
    return { opacity: down * 0.5, transform: [{ scale: 0.6 + 0.6 * down }] };
  });
  const countStyle = useAnimatedStyle(() => ({ transform: [{ scale: countPop.value }] }));

  return (
    <View style={styles.zone}>
      <Animated.Text
        style={[
          styles.count,
          { color: count === 0 ? color.textPrimary : ramps.textAt(count / FILL_AT) },
          countStyle,
        ]}
        accessibilityLiveRegion="polite"
      >
        {count}
      </Animated.Text>
      <View style={styles.button}>
        <CounterParticles progress={burst} />
        <CounterAddButton
          progress={progress}
          press={press}
          label="+1"
          accessibilityLabel="Try adding one"
          onPressIn={onPressIn}
          onPressOut={() => {
            press.value = withSpring(0, { damping: 16, stiffness: 340, mass: 0.65 });
          }}
          onAccessibilityTap={personTap}
        />
        <View style={styles.fingerSlot} pointerEvents="none">
          <Animated.View style={[styles.ripple, rippleStyle]} />
          <Animated.View style={[styles.finger, fingerStyle]} />
        </View>
      </View>
      <Text style={styles.hint}>{mine ? ' ' : 'Your turn — tap +1'}</Text>
    </View>
  );
}

const useStyles = createStyles(({ color }) => ({
  zone: { alignSelf: 'stretch', alignItems: 'center', gap: 6 },
  count: {
    fontFamily: FONT.display,
    fontSize: 64,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  button: { width: 180, height: 150, alignItems: 'center', justifyContent: 'center' },
  fingerSlot: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  finger: {
    position: 'absolute',
    top: 60,
    left: 76,
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderWidth: 2.5,
    borderColor: withAlpha(color.scrim, 0.5),
    shadowColor: color.scrim,
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  ripple: {
    position: 'absolute',
    top: 52,
    left: 68,
    width: 62,
    height: 62,
    borderRadius: 31,
    borderWidth: 2,
    borderColor: color.white,
  },
  hint: { fontSize: 15, fontWeight: '600', color: color.textSecondary },
}));
