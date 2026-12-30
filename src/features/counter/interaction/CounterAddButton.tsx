import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../shared/components/Text';
import Animated, { interpolateColor, type SharedValue, useAnimatedStyle } from 'react-native-reanimated';

import { ON_PROGRESS, useTheme } from '../../../shared/theme';

const FACE = 108;
const GAP = 6;
const COLLAR_W = 4;
export const ADD_BUTTON_SIZE = FACE + (GAP + COLLAR_W) * 2;
/** How far the face stands proud of its base, and so how far it travels (~6 pt). */
const DEPTH = 6;
const INSET = (ADD_BUTTON_SIZE - FACE) / 2;

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = {
  progress: SharedValue<number>;
  /** 0 at rest, 1 fully depressed. */
  press: SharedValue<number>;
  label: string;
  /** Drawn instead of the label (a timer's start/stop glyph). */
  icon?: ReactNode;
  disabled?: boolean;
  accessibilityLabel: string;
  accessibilityHint?: string;
  onPressIn: () => void;
  onPressOut: () => void;
  /** VoiceOver activation (double tap) — a whole press in one event. */
  onAccessibilityTap?: () => void;
};

/**
 * The shutter release (protected): a fixed collar the face sinks into,
 * standing on a base it bottoms out against. Every tone comes from the arc's
 * ramp at the current progress. The whole press is one translate.
 */
export function CounterAddButton({ progress, press, label, icon, disabled, accessibilityLabel, accessibilityHint, onPressIn, onPressOut, onAccessibilityTap }: Props) {
  const { progress: ramps } = useTheme();
  const collarStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(progress.value, ramps.stops, ramps.ramp),
  }));
  const baseStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, ramps.stops, ramps.baseRamp),
  }));
  const faceStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, ramps.stops, ramps.faceRamp),
    transform: [{ translateY: press.value * DEPTH }],
  }));
  const sheenStyle = useAnimatedStyle(() => ({ opacity: 0.16 - press.value * 0.08 }));

  return (
    <View style={[styles.host, disabled && styles.disabled]}>
      <Animated.View style={[styles.collar, collarStyle]} pointerEvents="none" />
      <Animated.View style={[styles.base, baseStyle]} pointerEvents="none" />
      <AnimatedPressable
        testID="add-button"
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ disabled: !!disabled }}
        accessibilityActions={onAccessibilityTap ? [{ name: 'activate' }] : undefined}
        onAccessibilityAction={onAccessibilityTap ? () => onAccessibilityTap() : undefined}
        style={[styles.face, faceStyle]}
      >
        <Animated.View style={[styles.sheen, sheenStyle]} pointerEvents="none" />
        {icon ?? (
          <Text style={styles.label} allowFontScaling={false}>
            {label}
          </Text>
        )}
      </AnimatedPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  host: { width: ADD_BUTTON_SIZE, height: ADD_BUTTON_SIZE, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.45 },
  collar: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: ADD_BUTTON_SIZE,
    height: ADD_BUTTON_SIZE,
    borderRadius: ADD_BUTTON_SIZE / 2,
    borderWidth: COLLAR_W,
  },
  base: { position: 'absolute', top: INSET + DEPTH, left: INSET, width: FACE, height: FACE, borderRadius: FACE / 2 },
  face: {
    position: 'absolute',
    top: INSET,
    left: INSET,
    width: FACE,
    height: FACE,
    borderRadius: FACE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  sheen: {
    position: 'absolute',
    top: FACE * 0.08,
    width: FACE * 0.68,
    height: FACE * 0.42,
    borderRadius: FACE * 0.34,
    backgroundColor: '#FFFFFF',
  },
  label: { color: ON_PROGRESS, fontSize: 38, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
