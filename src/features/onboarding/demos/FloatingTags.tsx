import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../../shared/components/Text';
import Animated, {
  cancelAnimation,
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { createStyles, FONT, useTheme, radius } from '../../../shared/theme';

const ROWS: string[][] = [
  ['workouts', 'minutes'],
  ['pages', 'applications', 'miles'],
  ['questions', 'chapters'],
  ['sessions'],
];
const TAGS = ROWS.flat();
/** Visit order for the "+1" highlight, spread across the cloud. */
const VISIT = [1, 5, 2, 7, 0, 4, 6, 3];
const LOOP_MS = 7000;
const VISIT_MS = 1500;

/**
 * Onboarding page 2: the example units drift on one shared clock (each tag
 * samples it at its own phase and integer frequency, so the loop is
 * seamless), and one tag at a time "counts" — tints along the progress ramp
 * and lifts a +1.
 */
export function FloatingTags({ active, reduceMotion }: { active: boolean; reduceMotion: boolean }) {
  const styles = useStyles();
  const clock = useSharedValue(0);
  const enter = useSharedValue(reduceMotion ? 1 : 0);
  const pop = useSharedValue(0);
  const [visit, setVisit] = useState(-1);

  useEffect(() => {
    if (!active || reduceMotion) {
      cancelAnimation(clock);
      if (reduceMotion) enter.value = 1;
      return;
    }
    enter.value = 0;
    enter.value = withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) });
    clock.value = 0;
    clock.value = withRepeat(
      withTiming(1, { duration: LOOP_MS, easing: Easing.linear }),
      -1,
      false,
    );
    let step = 0;
    const tick = () => {
      setVisit(VISIT[step % VISIT.length]!);
      step += 1;
      pop.value = 0;
      pop.value = withTiming(1, { duration: 1200, easing: Easing.out(Easing.cubic) });
    };
    const first = setTimeout(tick, 700);
    const id = setInterval(tick, VISIT_MS);
    return () => {
      clearTimeout(first);
      clearInterval(id);
      cancelAnimation(clock);
    };
  }, [active, reduceMotion, clock, enter, pop]);

  let index = 0;
  return (
    <View
      style={styles.cloud}
      accessible
      accessibilityLabel={`Examples of what you can count: ${TAGS.join(', ')}.`}
    >
      {ROWS.map((row, r) => (
        <View key={r} style={[styles.row, { marginLeft: r % 2 === 0 ? -18 : 18 }]}>
          {row.map((tag) => {
            const i = index++;
            return (
              <Tag
                key={tag}
                label={tag}
                index={i}
                clock={clock}
                enter={enter}
                pop={pop}
                lit={active && !reduceMotion && visit === i}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
}

function Tag({
  label,
  index,
  clock,
  enter,
  pop,
  lit,
}: {
  label: string;
  index: number;
  clock: SharedValue<number>;
  enter: SharedValue<number>;
  pop: SharedValue<number>;
  lit: boolean;
}) {
  const styles = useStyles();
  const { progress: ramps } = useTheme();
  const phase = (index * 0.37) % 1;
  const freqY = 1 + (index % 2);
  const freqX = 1 + ((index + 1) % 2);
  const ampY = 5 + (index % 3) * 2;
  const ampX = 3 + ((index * 5) % 3);
  const tilt = index % 2 === 0 ? 2 : -2;
  const delay = (index / TAGS.length) * 0.45;
  const tint = ramps.at(index / (TAGS.length - 1));
  const ink = ramps.textAt(index / (TAGS.length - 1));

  const floatStyle = useAnimatedStyle(() => {
    const a = 2 * Math.PI * (clock.value * freqY + phase);
    const b = 2 * Math.PI * (clock.value * freqX + phase + 0.25);
    const raw = (enter.value - delay) / (1 - delay);
    const e = raw < 0 ? 0 : raw > 1 ? 1 : raw;
    // Pop rises fast, eases back: 0 → 1 → 0 over the visit.
    const p = lit ? Math.sin(Math.PI * Math.min(1, pop.value * 1.4)) : 0;
    return {
      opacity: e,
      transform: [
        { translateX: Math.sin(b) * ampX },
        { translateY: Math.sin(a) * ampY + (1 - e) * 24 - p * 4 },
        { rotate: `${Math.sin(a) * tilt}deg` },
        { scale: (0.7 + 0.3 * e) * (1 + 0.08 * p) },
      ],
    };
  });
  const glowStyle = useAnimatedStyle(() => ({
    opacity: lit ? 0.28 * Math.sin(Math.PI * Math.min(1, pop.value * 1.4)) : 0,
  }));
  const plusStyle = useAnimatedStyle(() => ({
    opacity: lit ? (pop.value < 0.15 ? pop.value / 0.15 : 1 - (pop.value - 0.15) / 0.85) : 0,
    transform: [{ translateY: -10 - 26 * pop.value }, { scale: 0.8 + 0.3 * pop.value }],
  }));

  return (
    <Animated.View style={[styles.tagHost, floatStyle]}>
      <View style={styles.tag}>
        <Animated.View
          style={[styles.glow, { backgroundColor: tint, borderColor: tint }, glowStyle]}
        />
        <Text style={styles.tagText}>{label}</Text>
      </View>
      <Animated.Text style={[styles.plus, { color: ink }, plusStyle]}>+1</Animated.Text>
    </Animated.View>
  );
}

const useStyles = createStyles(({ color }) => ({
  cloud: { alignItems: 'center', justifyContent: 'center', gap: 18 },
  row: { flexDirection: 'row', justifyContent: 'center', gap: 12 },
  tagHost: { alignItems: 'center' },
  tag: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radius.pill,
    backgroundColor: color.card,
    borderWidth: 1,
    borderColor: color.surface,
    overflow: 'hidden',
  },
  glow: { ...StyleSheet.absoluteFill, borderRadius: radius.pill, borderWidth: 1 },
  tagText: { fontSize: 17, fontWeight: '600', color: color.textPrimary },
  plus: { fontFamily: FONT.display, position: 'absolute', top: 0, fontSize: 17, fontWeight: '800' },
}));
