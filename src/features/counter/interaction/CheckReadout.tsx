import { View } from 'react-native';
import Animated, { interpolate, type SharedValue, useAnimatedStyle } from 'react-native-reanimated';

import { Icon } from '../../../shared/components';
import { createStyles, FONT, useTheme } from '../../../shared/theme';
import { RING_HOLE } from './CounterProgressRing';

/**
 * The ring's centre for a Counter you just complete (D-041): no number,
 * only "To do" — and, as the displayed value chases from 0 to 1 with the
 * ring, a check that swells in where the words were.
 */
export function CheckReadout({ displayed }: { displayed: SharedValue<number> }) {
  const styles = useStyles();
  const { progress } = useTheme();
  const doneTint = progress.textRamp[progress.textRamp.length - 1];
  const todoStyle = useAnimatedStyle(() => {
    const d = Math.min(1, Math.max(0, displayed.value));
    return { opacity: 1 - d, transform: [{ scale: 1 - d * 0.2 }] };
  });
  const doneStyle = useAnimatedStyle(() => {
    const d = Math.min(1, Math.max(0, displayed.value));
    return { opacity: d, transform: [{ scale: interpolate(d, [0, 0.7, 1], [0.4, 1.12, 1]) }] };
  });
  return (
    <View style={styles.box} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.Text style={[styles.todo, todoStyle]} allowFontScaling={false}>
        To do
      </Animated.Text>
      <Animated.View style={[styles.done, doneStyle]}>
        <Icon name="check" size={92} tint={doneTint} strokeWidth={2.6} />
      </Animated.View>
    </View>
  );
}

const useStyles = createStyles(({ color }) => ({
  box: { width: RING_HOLE, height: 110, alignItems: 'center', justifyContent: 'center' },
  todo: { fontFamily: FONT.display, color: color.textSecondary, fontSize: 38, fontWeight: '800', letterSpacing: -0.3 },
  done: { position: 'absolute' },
}));
