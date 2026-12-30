import { type StyleProp, View, type ViewStyle } from 'react-native';
import Animated, { type SharedValue, useAnimatedStyle } from 'react-native-reanimated';
import { createStyles, FONT } from '../../../shared/theme';

/** Share of the reveal spent handing off between words. */
const STAGGER_SPAN = 0.62;
const RISE = 8;

/** Ease-out with a small overshoot, so each word settles rather than stops. */
function settle(x: number): number {
  'worklet';
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const t = x - 1;
  return 1 + c3 * t * t * t + c1 * t * t;
}

function Word({ text, delay, progress }: { text: string; delay: number; progress: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const raw = (progress.value - delay) / (1 - delay);
    const p = raw < 0 ? 0 : raw > 1 ? 1 : raw;
    const fade = p < 0.6 ? p / 0.6 : 1;
    return { opacity: fade, transform: [{ translateY: (1 - settle(p)) * RISE }] };
  });
  const styles = useStyles();
  return <Animated.Text style={[styles.word, style]}>{text}</Animated.Text>;
}

/**
 * The message arrives a word at a time (protected). Every word reads the same
 * shared value, so the cascade costs no extra values and no JS-thread work.
 */
export function CeremonyMessage({ text, progress, style }: { text: string; progress: SharedValue<number>; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return null;
  return (
    <View style={[styles.row, style]} pointerEvents="none" accessible accessibilityLabel={text} accessibilityLiveRegion="polite">
      {words.map((w, i) => (
        <Word key={`${text}-${i}`} text={w} delay={(i / words.length) * STAGGER_SPAN} progress={progress} />
      ))}
    </View>
  );
}

const useStyles = createStyles(({ color }) => ({
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 6, rowGap: 2 },
  word: { fontFamily: FONT.display, color: color.onScrim, fontSize: 20, fontWeight: '600' },
}));
