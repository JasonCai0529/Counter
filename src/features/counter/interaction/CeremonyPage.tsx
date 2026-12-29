import { StyleSheet, View } from 'react-native';
import Animated, {
  interpolate,
  type SharedValue,
  useAnimatedProps,
  useAnimatedStyle,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { color, FONT, rampAt } from '../../../shared/theme';
import { Text } from '../../../shared/components/Text';

const AnimatedPath = Animated.createAnimatedComponent(Path);

const W = 204;
const H = 220;
const BAND = 50;
const CHECK_LEN = 64;

/** "28" fills the page; "22–28", "Dec 5" or a long goal step down so they fit on one line. */
function bigSize(text: string) {
  const n = text.length;
  const fontSize = n <= 2 ? 84 : n <= 3 ? 70 : n <= 5 ? 52 : n <= 7 ? 40 : 30;
  return { fontSize, lineHeight: Math.round(fontSize * 1.1) };
}

export type CeremonyLeafContent = { band: string; big: string; sub: string; done: string };

/**
 * The CEREMONY's calendar page (D-052). It rises over the ring at the
 * crossing, then the top page tears from its top edge and falls away,
 * leaving a Done page whose check draws itself. The page belongs to the
 * target's period (a day, a week, a month, or the goal for lifetime), from
 * `ceremonyLeaf`. Decorative: the celebration is announced elsewhere.
 */
export function CeremonyPage({
  leaf,
  pageIn,
  tearOff,
}: {
  leaf: CeremonyLeafContent;
  pageIn: SharedValue<number>;
  tearOff: SharedValue<number>;
}) {
  const padStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, pageIn.value)),
    transform: [{ scale: 0.82 + 0.18 * pageIn.value }],
  }));
  const frontStyle = useAnimatedStyle(() => {
    const t = tearOff.value;
    return {
      opacity: interpolate(t, [0, 0.7, 1], [1, 1, 0]),
      transform: [
        { perspective: 700 },
        { translateX: interpolate(t, [0, 0.35, 1], [0, -6, -120]) },
        { translateY: interpolate(t, [0, 0.35, 1], [0, 30, 560]) },
        { rotate: `${interpolate(t, [0, 0.18, 0.35, 1], [0, -3, -10, -48])}deg` },
        { rotateX: `${interpolate(t, [0, 0.18, 0.35, 1], [0, -18, -30, -70])}deg` },
      ],
    };
  });
  const checkProps = useAnimatedProps(() => {
    const p = Math.min(1, Math.max(0, (tearOff.value - 0.3) / 0.4));
    return { strokeDashoffset: CHECK_LEN * (1 - p) };
  });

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
                stroke={rampAt(0)}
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
          <View style={[styles.band, { backgroundColor: rampAt(1) }]}>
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
}

const styles = StyleSheet.create({
  wrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  pad: { width: W, height: H },
  under: {
    position: 'absolute',
    left: 6,
    top: 8,
    width: W,
    height: H,
    borderRadius: 24,
    backgroundColor: '#E2E8E5',
  },
  leaf: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: W,
    height: H,
    borderRadius: 24,
    backgroundColor: color.white,
    overflow: 'hidden',
  },
  front: { transformOrigin: 'top' },
  band: { height: BAND, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  bandText: { color: color.white, fontSize: 19, fontWeight: '800', letterSpacing: 1.2 },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 14 },
  big: {
    fontFamily: FONT.display,
    fontWeight: '800',
    color: color.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  caption: { fontSize: 15, fontWeight: '700', color: color.textSecondary },
});
