import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  type SharedValue,
  useAnimatedProps,
  useAnimatedStyle,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { createStyles, FONT, useTheme } from '../../../shared/theme';
import { Text } from '../../../shared/components/Text';

const AnimatedPath = Animated.createAnimatedComponent(Path);

const W = 204;
const H = 220;
const BAND = 50;
const CORNER = 24;
const CHECK_LEN = 64;

/** Where the tear stops peeling and the page falls, as a share of the tear. */
const PEEL_END = 0.35;
const FALL_START = 0.2;
/** The page fades only in the last part of its fall. */
const FADE_START = 0.7;

/** Eases 0→1 between `a` and `b`, starting and stopping at rest. */
function smooth(a: number, b: number, t: number): number {
  'worklet';
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
}

/** 0→1 from `start` on, slow at first and quickening, like a drop. */
function drop(start: number, t: number): number {
  'worklet';
  const x = Math.max(0, (t - start) / (1 - start));
  return x * x;
}

/** "28" fills the page; "22–28", "Dec 5" or a long goal step down so they fit on one line. */
function bigSize(text: string) {
  const n = text.length;
  const fontSize = n <= 2 ? 84 : n <= 3 ? 70 : n <= 5 ? 52 : n <= 7 ? 40 : 30;
  return { fontSize, lineHeight: Math.round(fontSize * 1.1) };
}

export type CeremonyLeafContent = { band: string; big: string; sub: string; done: string };

/**
 * The CEREMONY's calendar page (D-052). It rises over the ring at the
 * crossing, then the top page peels from its top edge and drops away,
 * leaving a Done page whose check draws itself. The page belongs to the
 * target's period (a day, a week, a month, or the goal for lifetime), from
 * `ceremonyLeaf`. Decorative: the celebration is announced elsewhere.
 *
 * Mounted ahead of time and hidden at `pageIn` 0, so nothing is created at
 * the crossing. Every motion is a smooth curve of the tear's progress (a peel
 * that eases in and out, then a drop that gathers speed), so the page never
 * changes speed abruptly. No layer here clips its children: rounding by
 * clipping on a page turning in 3D is redrawn every frame on device.
 */
export const CeremonyPage = memo(function CeremonyPage({
  leaf,
  pageIn,
  tearOff,
}: {
  leaf: CeremonyLeafContent;
  pageIn: SharedValue<number>;
  tearOff: SharedValue<number>;
}) {
  const styles = useStyles();
  const { color, progress: ramps } = useTheme();
  const padStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, pageIn.value)),
    transform: [{ scale: 0.86 + 0.14 * pageIn.value }],
  }));
  const frontStyle = useAnimatedStyle(() => {
    const t = tearOff.value;
    const peel = smooth(0, PEEL_END, t);
    const fall = drop(FALL_START, t);
    return {
      opacity: 1 - smooth(FADE_START, 1, t),
      transform: [
        { perspective: 700 },
        { translateX: -6 * peel - 114 * fall },
        { translateY: 30 * peel + 530 * fall },
        { rotate: `${-10 * peel - 38 * fall}deg` },
        // Positive: the bottom lifts toward the viewer, as a page torn off a
        // pad does. Tilting it away sends it behind the Done page, which
        // hid it for the first part of the tear.
        { rotateX: `${24 * peel + 36 * fall}deg` },
      ],
    };
  });
  const checkProps = useAnimatedProps(() => ({
    strokeDashoffset: CHECK_LEN * (1 - smooth(0.3, 0.75, tearOff.value)),
  }));

  return (
    <View style={styles.wrap} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[styles.pad, padStyle]}>
        <View style={styles.under} />
        <View style={styles.leaf}>
          <View style={[styles.band, { backgroundColor: color.accent }]}>
            <Text style={styles.bandText}>DONE</Text>
          </View>
          <View style={styles.body}>
            <Svg width={64} height={50} viewBox="0 0 64 50">
              <AnimatedPath
                d="M6 26l18 17L58 7"
                fill="none"
                stroke={ramps.at(0)}
                strokeWidth={8}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={CHECK_LEN}
                animatedProps={checkProps}
              />
            </Svg>
            <Text style={styles.caption} numberOfLines={1} adjustsFontSizeToFit>
              {leaf.done}
            </Text>
          </View>
        </View>
        <Animated.View style={[styles.leaf, styles.front, frontStyle]}>
          <View style={[styles.band, { backgroundColor: ramps.at(1) }]}>
            <Text style={styles.bandText} numberOfLines={1} adjustsFontSizeToFit>
              {leaf.band}
            </Text>
          </View>
          <View style={styles.body}>
            <Text style={[styles.big, bigSize(leaf.big)]} numberOfLines={1}>
              {leaf.big}
            </Text>
            <Text style={styles.caption} numberOfLines={1} adjustsFontSizeToFit>
              {leaf.sub}
            </Text>
          </View>
        </Animated.View>
      </Animated.View>
    </View>
  );
});

const useStyles = createStyles(({ color }) => ({
  wrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  pad: { width: W, height: H },
  under: {
    position: 'absolute',
    left: 6,
    top: 8,
    width: W,
    height: H,
    borderRadius: CORNER,
    backgroundColor: color.pageUnder,
  },
  leaf: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: W,
    height: H,
    borderRadius: CORNER,
    backgroundColor: color.white,
  },
  front: { transformOrigin: 'top' },
  // The band rounds its own top corners, so the page needn't clip to its shape.
  band: {
    height: BAND,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderTopLeftRadius: CORNER,
    borderTopRightRadius: CORNER,
  },
  bandText: { color: color.white, fontSize: 19, fontWeight: '800', letterSpacing: 1.2 },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 14 },
  big: {
    fontFamily: FONT.display,
    fontWeight: '800',
    color: color.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  caption: { fontSize: 15, fontWeight: '700', color: color.textSecondary },
}));
