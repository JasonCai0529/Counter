import { useId } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, Line, LinearGradient, Rect, Stop } from 'react-native-svg';

import { haptics } from '../../platform/haptics/haptics';
import { preferences } from '../../platform/preferences/preferences';
import { Icon } from '../../shared/components';
import { SafeArea } from '../../shared/components/SafeArea';
import { Text } from '../../shared/components/Text';
import { useReduceMotion } from '../../shared/hooks/useReduceMotion';
import {
  createStyles,
  FONT,
  SCREEN_PADDING,
  setTheme,
  space,
  type Theme,
  THEMES,
  useTheme,
} from '../../shared/theme';
import { AnimatedProgressNumber } from '../counter/interaction/AnimatedProgressNumber';
import { ADD_BUTTON_SIZE, CounterAddButton } from '../counter/interaction/CounterAddButton';
import {
  CounterProgressRing,
  RING_HOLE,
  RING_SIZE,
} from '../counter/interaction/CounterProgressRing';
import { EdgeFade, FADE_H } from '../dashboard/EdgeFade';

/** The Counter's dial has twelve sections, so the sample counts to twelve. */
const SECTIONS = 12;
/** Empty to full: long enough to watch the colour change. */
const RUN_MS = 1500;

/**
 * Settings → Theme (D-062). Each theme is a change, so choosing one plays it:
 * the whole app recolours, and the dial runs from empty to full in the new
 * colours. Below, every theme's dial is unrolled into a straight gauge on its
 * own ground, so they can be compared at a glance.
 */
export function ThemeScreen() {
  const styles = useStyles();
  const theme = useTheme();
  const { reduceMotionRef } = useReduceMotion();
  const progress = useSharedValue(1);

  const choose = (next: Theme) => {
    haptics.selection();
    if (next.id !== theme.id) {
      setTheme(next.id);
      preferences.setThemeId(next.id);
    }
    // Choosing the current theme again plays it again.
    if (reduceMotionRef.current) return;
    progress.set(0);
    progress.set(withTiming(1, { duration: RUN_MS, easing: Easing.inOut(Easing.quad) }));
  };

  return (
    <SafeArea style={styles.screen} edges={['bottom']}>
      <Preview progress={progress} />
      <View style={styles.choices}>
        <ScrollView contentContainerStyle={styles.list}>
          <View
            style={styles.group}
            accessibilityRole="radiogroup"
            accessibilityLabel="Choose a theme"
          >
            {THEMES.map((t) => (
              <Choice key={t.id} theme={t} selected={t.id === theme.id} onPress={() => choose(t)} />
            ))}
          </View>
          <Text style={styles.footer}>
            The app icon and launch screen keep their original colours.
          </Text>
        </ScrollView>
        <EdgeFade edge="top" />
      </View>
    </SafeArea>
  );
}

/** The Counter's own ring, number and Add button, scaled down. A picture: nothing here counts. */
function Preview({ progress }: { progress: ReturnType<typeof useSharedValue<number>> }) {
  const styles = useStyles();
  const { name, change, color, progress: ramps } = useTheme();
  const press = useSharedValue(0);
  const count = useDerivedValue(() => Math.round(progress.value * SECTIONS));
  const numberStyle = useAnimatedStyle(() => ({
    color: interpolateColor(progress.value, ramps.stops, ramps.textRamp),
  }));
  return (
    <View
      style={styles.preview}
      accessible
      accessibilityLabel={`${name}. ${change}.`}
      pointerEvents="none"
      testID="theme-preview"
    >
      <View style={styles.ringBox}>
        <View style={styles.ringScale}>
          <CounterProgressRing progress={progress} tickColor={color.background}>
            <AnimatedProgressNumber
              value={count}
              initial={SECTIONS}
              style={[styles.number, numberStyle]}
            />
          </CounterProgressRing>
        </View>
      </View>
      <View style={styles.words}>
        <Text style={styles.name}>{name}</Text>
        <Text style={styles.change}>{change}</Text>
        <View style={styles.buttonBox}>
          <View style={styles.buttonScale}>
            <CounterAddButton
              progress={progress}
              press={press}
              label="+1"
              accessibilityLabel=""
              onPressIn={noop}
              onPressOut={noop}
            />
          </View>
        </View>
      </View>
    </View>
  );
}

const noop = () => {};

function Choice({
  theme,
  selected,
  onPress,
}: {
  theme: Theme;
  selected: boolean;
  onPress: () => void;
}) {
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.choice,
        {
          backgroundColor: theme.color.background,
          borderColor: selected ? theme.color.accent : theme.color.surface,
        },
        pressed && styles.choicePressed,
      ]}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`${theme.name}. ${theme.change}`}
      testID={`theme-${theme.id}`}
    >
      <Text style={styles.choiceName} numberOfLines={1}>
        {theme.name}
      </Text>
      <Gauge theme={theme} />
      <View style={styles.check}>
        {selected ? (
          <Icon name="check" size={20} tint={theme.color.accent} strokeWidth={3} />
        ) : null}
      </View>
    </Pressable>
  );
}

const GAUGE_H = 14;

/** The dial unrolled: the theme's whole ramp, cut into the same twelve sections. */
function Gauge({ theme }: { theme: Theme }) {
  const styles = useStyles();
  const id = useId();
  const { ramp, stops } = theme.progress;
  return (
    <View style={styles.gauge}>
      <Svg width="100%" height={GAUGE_H}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
            {ramp.map((c, i) => (
              <Stop key={i} offset={stops[i]!} stopColor={c} />
            ))}
          </LinearGradient>
        </Defs>
        <Rect width="100%" height={GAUGE_H} rx={GAUGE_H / 2} fill={`url(#${id})`} />
        {Array.from({ length: SECTIONS - 1 }, (_, i) => {
          const x = `${((i + 1) / SECTIONS) * 100}%`;
          return (
            <Line
              key={i}
              x1={x}
              x2={x}
              y1={GAUGE_H * 0.28}
              y2={GAUGE_H * 0.72}
              stroke={theme.color.background}
              strokeWidth={1.4}
              strokeLinecap="round"
            />
          );
        })}
      </Svg>
    </View>
  );
}

const RING_SCALE = 0.64;
const BUTTON_SCALE = 0.5;

const useStyles = createStyles(({ color, type }) => ({
  screen: { flex: 1, backgroundColor: color.background },
  preview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: space.xs,
    paddingBottom: space.xs,
  },
  // Drawn full size and scaled, so these are the Counter's own proportions.
  ringBox: {
    width: RING_SIZE * RING_SCALE,
    height: RING_SIZE * RING_SCALE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringScale: { transform: [{ scale: RING_SCALE }] },
  number: {
    fontFamily: FONT.display,
    fontSize: 78,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
    width: RING_HOLE,
    padding: 0,
  },
  words: { flex: 1, gap: space.xxs },
  name: { ...type.question },
  change: { ...type.secondary },
  buttonBox: {
    width: ADD_BUTTON_SIZE * BUTTON_SCALE,
    height: ADD_BUTTON_SIZE * BUTTON_SCALE,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: space.xs,
  },
  buttonScale: { transform: [{ scale: BUTTON_SCALE }] },
  choices: { flex: 1 },
  list: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: FADE_H,
    paddingBottom: space.lg,
    gap: space.sm,
  },
  group: { gap: space.xs },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 54,
    paddingLeft: space.md,
    paddingRight: space.sm,
    borderRadius: 16,
    borderWidth: 2,
  },
  choicePressed: { opacity: 0.7 },
  choiceName: { ...type.counterTitle, width: 92 },
  gauge: { flex: 1 },
  check: { width: 20, height: 20 },
  footer: {
    ...type.caption,
    fontWeight: '500',
    lineHeight: 18,
    paddingHorizontal: space.xxs,
  },
}));
