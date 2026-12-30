import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../../shared/components/Text';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { createStyles, radius, space, withAlpha } from '../../shared/theme';

const VISIBLE_MS = 5000;

export type UndoBarHandle = {
  show: (label: string) => void;
  hide: () => void;
};

/**
 * A lightweight action bar for the latest add (docs/03 Immediate Undo). It
 * owns its own state, so showing it re-renders only itself — never the
 * Counter stage. It floats just below the header: clear of the Add button
 * (tapping continues) and of the History/Statistics links.
 */
export const UndoBar = forwardRef<UndoBarHandle, { onUndo: () => void; topOffset: number }>(function UndoBar({ onUndo, topOffset }, ref) {
  const styles = useStyles();
  const [label, setLabel] = useState<string | null>(null);
  const labelRef = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const set = useCallback((next: string | null) => {
    // Rapid taps repeat the same label: only re-render when it changes.
    if (labelRef.current === next) return;
    labelRef.current = next;
    setLabel(next);
  }, []);

  const hide = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    set(null);
  }, [set]);

  useImperativeHandle(
    ref,
    () => ({
      show(next) {
        if (timer.current) clearTimeout(timer.current);
        set(next);
        timer.current = setTimeout(() => set(null), VISIBLE_MS);
      },
      hide,
    }),
    [hide, set],
  );

  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  if (!label) return null;
  return (
    <Animated.View entering={FadeIn.duration(140)} exiting={FadeOut.duration(160)} style={[styles.wrap, { top: topOffset }]} pointerEvents="box-none">
      <View style={styles.bar} accessibilityLiveRegion="polite">
        <Text style={styles.label} numberOfLines={1}>
          {label}
        </Text>
        <Pressable
          testID="undo-button"
          onPress={() => {
            hide();
            onUndo();
          }}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={`Undo. ${label}`}
          style={({ pressed }) => [styles.undo, pressed && { opacity: 0.6 }]}
        >
          <Text style={styles.undoText}>Undo</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
});

export type ToastHandle = { show: (message: string, tone?: 'error' | 'info') => void };

/** A calm transient notice; errors stay longer and are announced. */
export const Toast = forwardRef<ToastHandle, { topInset: number }>(function Toast({ topInset }, ref) {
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
    <Animated.View entering={FadeIn.duration(140)} exiting={FadeOut.duration(160)} style={[styles.toastWrap, { top: topInset + space.xs }]} pointerEvents="box-none">
      <Pressable onPress={() => setState(null)} accessibilityRole="alert" accessibilityLiveRegion="assertive" style={[styles.toast, state.tone === 'error' && styles.toastError]}>
        <Text style={styles.toastText}>{state.message}</Text>
      </Pressable>
    </Animated.View>
  );
});

const useStyles = createStyles(({ color }) => ({
  wrap: { position: 'absolute', left: space.lg, right: space.lg, alignItems: 'center', zIndex: 20 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 48,
    paddingLeft: space.lg,
    paddingRight: space.xs,
    borderRadius: radius.pill,
    backgroundColor: color.accent,
    maxWidth: 420,
  },
  label: { color: color.onAccent, fontSize: 15, fontWeight: '600', flexShrink: 1 },
  undo: { minHeight: 40, minWidth: 64, paddingHorizontal: space.md, borderRadius: radius.pill, backgroundColor: withAlpha(color.onAccent, 0.16), alignItems: 'center', justifyContent: 'center' },
  undoText: { color: color.onAccent, fontSize: 15, fontWeight: '800' },
  toastWrap: { position: 'absolute', left: space.lg, right: space.lg, alignItems: 'center', zIndex: 30 },
  toast: { paddingHorizontal: space.lg, paddingVertical: space.sm, borderRadius: radius.control, backgroundColor: color.textPrimary, maxWidth: 440 },
  toastError: { backgroundColor: color.destructive },
  toastText: { color: color.white, fontSize: 15, fontWeight: '600', lineHeight: 20 },
}));
