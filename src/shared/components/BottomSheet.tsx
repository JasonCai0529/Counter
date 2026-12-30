import { createContext, useContext, useEffect, type ReactNode } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  StyleSheet,
  View,
  type ScrollViewProps,
} from 'react-native';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
  type NativeGesture,
} from 'react-native-gesture-handler';
import Animated, {
  interpolate,
  runOnJS,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { createStyles, radius, space } from '../theme';

type Props = {
  onDismiss: () => void;
  /** VoiceOver name of the backdrop, which dismisses the sheet. */
  dismissLabel?: string;
  visible?: boolean;
  /** Space between the sheet's direct children. */
  gap?: number;
  children: ReactNode;
};

/** How far down the sheet must be pulled, as a share of its height, to close on release. */
const CLOSE_FRACTION = 0.25;
/** A downward flick this fast (points per second) closes the sheet however far it moved. */
const CLOSE_VELOCITY = 900;
/** Vertical movement before a drag counts, so taps on fields and buttons are unaffected. */
const DRAG_SLOP = 12;
/** Sideways movement that hands the touch to horizontal lists (the day chips). */
const SIDEWAYS_SLOP = 16;
const CLOSE_MS = 200;
const SETTLE = { damping: 22, stiffness: 260 };

type ScrollLink = { scrollY: SharedValue<number>; gesture: NativeGesture };
const SheetScroll = createContext<ScrollLink | null>(null);

/**
 * The slide-up sheet the entry and task forms share: a dimmed backdrop that
 * dismisses on tap, a grip, and content that rides above the keyboard and
 * the home indicator.
 *
 * Pulling the sheet down closes it, like an iOS sheet. A drag inside the
 * sheet's `SheetScrollView` first scrolls its content back to the top, and
 * only then moves the sheet.
 */
export function BottomSheet({
  onDismiss,
  dismissLabel = 'Cancel',
  visible = true,
  gap = space.md,
  children,
}: Props) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();

  const drag = useSharedValue(0);
  const height = useSharedValue(0);
  const scrollY = useSharedValue(0);
  // The pan's translation when the sheet started following the finger;
  // -1 while it isn't following (the content is still scrolling to its top).
  const followFrom = useSharedValue(-1);

  // A sheet kept mounted (AmountEntrySheet) opens again from its resting place.
  useEffect(() => {
    if (visible) drag.set(0);
  }, [visible, drag]);

  const close = () => {
    Keyboard.dismiss();
    onDismiss();
  };

  const scrollGesture = Gesture.Native();
  const pull = Gesture.Pan()
    .activeOffsetY(DRAG_SLOP)
    .failOffsetX([-SIDEWAYS_SLOP, SIDEWAYS_SLOP])
    .simultaneousWithExternalGesture(scrollGesture)
    .onStart(() => {
      followFrom.set(-1);
    })
    .onUpdate((e) => {
      if (followFrom.get() < 0) {
        if (scrollY.get() > 0) return;
        followFrom.set(e.translationY);
      }
      drag.set(Math.max(0, e.translationY - followFrom.get()));
    })
    .onEnd((e) => {
      const far = drag.get() > height.get() * CLOSE_FRACTION;
      const flick = e.velocityY > CLOSE_VELOCITY && drag.get() > 0;
      if (followFrom.get() >= 0 && (far || flick)) {
        drag.set(
          withTiming(height.get() + insets.bottom, { duration: CLOSE_MS }, (done) => {
            if (done) runOnJS(close)();
          }),
        );
      } else {
        drag.set(withSpring(0, SETTLE));
      }
    });

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: drag.get() }] }));
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: height.get() > 0 ? interpolate(drag.get(), [0, height.get()], [1, 0], 'clamp') : 1,
  }));

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onDismiss}>
      <GestureHandlerRootView style={styles.fill}>
        <KeyboardAvoidingView behavior="padding" style={styles.frame}>
          <Animated.View style={[styles.backdrop, backdropStyle]} pointerEvents="none" />
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={onDismiss}
            accessibilityLabel={dismissLabel}
            accessibilityRole="button"
          />
          <GestureDetector gesture={pull}>
            <Animated.View
              style={[styles.sheet, { gap, paddingBottom: insets.bottom + space.md }, sheetStyle]}
              onLayout={(e) => {
                height.set(e.nativeEvent.layout.height);
              }}
              accessibilityViewIsModal
              onAccessibilityEscape={onDismiss}
            >
              <View style={styles.grip} />
              <SheetScroll.Provider value={{ scrollY, gesture: scrollGesture }}>
                {children}
              </SheetScroll.Provider>
            </Animated.View>
          </GestureDetector>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}

/**
 * The scrolling body of a `BottomSheet`. Use it in place of `ScrollView` so
 * pulling down scrolls the content to its top before it moves the sheet.
 */
export function SheetScrollView(props: ScrollViewProps) {
  const link = useContext(SheetScroll);
  const fallback = useSharedValue(0);
  const scrollY = link?.scrollY ?? fallback;
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.set(e.contentOffset.y);
  });
  const view = <Animated.ScrollView {...props} onScroll={onScroll} scrollEventThrottle={16} />;
  return link ? <GestureDetector gesture={link.gesture}>{view}</GestureDetector> : view;
}

const useStyles = createStyles(({ color }) => ({
  fill: { flex: 1 },
  frame: { flex: 1, justifyContent: 'flex-end' },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: color.sheetBackdrop,
  },
  sheet: {
    backgroundColor: color.background,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingHorizontal: space.lg,
    paddingTop: space.xs,
    maxHeight: '92%',
  },
  grip: {
    alignSelf: 'center',
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: color.surface,
    marginBottom: space.xxs,
  },
}));
