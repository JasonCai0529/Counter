import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../shared/components/Text';
import Animated, { interpolateColor, type SharedValue, useAnimatedStyle } from 'react-native-reanimated';

import { Icon } from '../../../shared/components';
import { FONT, ON_PROGRESS, useTheme } from '../../../shared/theme';

const FACE_W = 220;
const FACE_H = 76;
const GAP = 6;
const COLLAR_W = 4;
const RIM = GAP + COLLAR_W;
export const COMPLETE_BUTTON_W = FACE_W + RIM * 2;
export const COMPLETE_BUTTON_H = FACE_H + RIM * 2;
/** Same travel as the round Add button, so the press feels the same. */
const DEPTH = 6;
const RADIUS = 26;

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = {
  progress: SharedValue<number>;
  /** 0 at rest, 1 fully depressed. */
  press: SharedValue<number>;
  /** This period is done: the button rests at the end of the ramp and takes no press. */
  done: boolean;
  disabled?: boolean;
  accessibilityHint?: string;
  onPressIn: () => void;
  onPressOut: () => void;
  onAccessibilityTap?: () => void;
};

/**
 * The Add button for a Counter you just complete (D-041): the round
 * shutter's build — a fixed collar, a face that sinks onto its base, every
 * tone from the ramp at the current progress — drawn as a wide key that
 * says what it does. Once done it rests at the ramp's end, checked.
 */
export function CounterCompleteButton({ progress, press, done, disabled, accessibilityHint, onPressIn, onPressOut, onAccessibilityTap }: Props) {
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
        testID="complete-button"
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        disabled={disabled || done}
        accessibilityRole="button"
        accessibilityLabel={done ? 'Completed' : 'Complete'}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ disabled: !!disabled || done, checked: done }}
        accessibilityActions={onAccessibilityTap ? [{ name: 'activate' }] : undefined}
        onAccessibilityAction={onAccessibilityTap ? () => onAccessibilityTap() : undefined}
        style={[styles.face, faceStyle]}
      >
        <Animated.View style={[styles.sheen, sheenStyle]} pointerEvents="none" />
        <View style={styles.content}>
          {done ? <Icon name="check" size={26} tint={ON_PROGRESS} strokeWidth={3} /> : null}
          <Text style={styles.label} allowFontScaling={false}>
            {done ? 'Completed' : 'Complete'}
          </Text>
        </View>
      </AnimatedPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  host: { width: COMPLETE_BUTTON_W, height: COMPLETE_BUTTON_H, alignItems: 'center' },
  disabled: { opacity: 0.45 },
  collar: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: COMPLETE_BUTTON_W,
    height: COMPLETE_BUTTON_H,
    borderRadius: RADIUS + RIM,
    borderWidth: COLLAR_W,
  },
  base: { position: 'absolute', top: RIM + DEPTH, left: RIM, width: FACE_W, height: FACE_H, borderRadius: RADIUS },
  face: {
    position: 'absolute',
    top: RIM,
    left: RIM,
    width: FACE_W,
    height: FACE_H,
    borderRadius: RADIUS,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  sheen: {
    position: 'absolute',
    top: FACE_H * 0.08,
    width: FACE_W * 0.8,
    height: FACE_H * 0.42,
    borderRadius: FACE_H * 0.3,
    backgroundColor: '#FFFFFF',
  },
  content: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { fontFamily: FONT.display, color: ON_PROGRESS, fontSize: 26, fontWeight: '800', letterSpacing: 0.2 },
});
