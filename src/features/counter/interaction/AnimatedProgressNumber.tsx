import { type StyleProp, TextInput, type TextStyle } from 'react-native';
import Animated, { type AnimatedStyle, type SharedValue, useAnimatedProps } from 'react-native-reanimated';

const AnimatedTextInput = Animated.createAnimatedComponent(TextInput);

/** One decimal at most; runs on the UI thread. */
export function formatWorklet(v: number): string {
  'worklet';
  const rounded = Math.round(v * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

type Props = {
  value: SharedValue<number>;
  initial?: number;
  /** A worklet that turns the value into text (default: one decimal at most). */
  format?: (v: number) => string;
  style?: StyleProp<AnimatedStyle<TextStyle>>;
};

/**
 * <Text> children can't be driven from the UI thread, so the number is a
 * non-editable TextInput whose `text` prop is written by a worklet — it moves
 * on the same frame as the press without a React render (protected).
 * Screen readers get the meaning from the stage's label instead.
 */
export function AnimatedProgressNumber({ value, initial = 0, format = formatWorklet, style }: Props) {
  const animatedProps = useAnimatedProps(() => {
    // `text` is a native prop not present in TextInput's public types.
    return { text: format(value.value), defaultValue: format(value.value) } as unknown as Record<string, unknown>;
  });
  return (
    <AnimatedTextInput
      animatedProps={animatedProps}
      editable={false}
      pointerEvents="none"
      allowFontScaling={false}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      defaultValue={format(initial)}
      style={style}
    />
  );
}
