import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Pressable } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { createStyles, radius, space } from '../theme';
import { Text } from './Text';

export type ToastHandle = { show: (message: string, tone?: 'error' | 'info') => void };

/** A calm transient notice; errors stay longer and are announced. */
export const Toast = forwardRef<ToastHandle, { topInset: number }>(function Toast(
  { topInset },
  ref,
) {
  const styles = useStyles();
  const [state, setState] = useState<{ message: string; tone: 'error' | 'info' } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useImperativeHandle(ref, () => ({
    show(message, tone = 'info') {
      if (timer.current) clearTimeout(timer.current);
      setState({ message, tone });
      timer.current = setTimeout(() => setState(null), tone === 'error' ? 6000 : 3000);
    },
  }));
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);
  if (!state) return null;
  return (
    <Animated.View
      entering={FadeIn.duration(140)}
      exiting={FadeOut.duration(160)}
      style={[styles.toastWrap, { top: topInset + space.xs }]}
      pointerEvents="box-none"
    >
      <Pressable
        onPress={() => setState(null)}
        accessibilityRole="alert"
        accessibilityLiveRegion="assertive"
        style={[styles.toast, state.tone === 'error' && styles.toastError]}
      >
        <Text style={styles.toastText}>{state.message}</Text>
      </Pressable>
    </Animated.View>
  );
});

const useStyles = createStyles(({ color }) => ({
  toastWrap: {
    position: 'absolute',
    left: space.lg,
    right: space.lg,
    alignItems: 'center',
    zIndex: 30,
  },
  toast: {
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderRadius: radius.control,
    backgroundColor: color.textPrimary,
    maxWidth: 440,
  },
  toastError: { backgroundColor: color.destructive },
  toastText: { color: color.white, fontSize: 15, fontWeight: '600', lineHeight: 20 },
}));
