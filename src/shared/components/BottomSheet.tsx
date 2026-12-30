import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, StyleSheet, View } from 'react-native';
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

/**
 * The slide-up sheet the entry and task forms share: a dimmed backdrop that
 * dismisses on tap, a grip, and content that rides above the keyboard and
 * the home indicator.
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
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onDismiss}>
      <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onDismiss}
          accessibilityLabel={dismissLabel}
          accessibilityRole="button"
        />
        <View
          style={[styles.sheet, { gap, paddingBottom: insets.bottom + space.md }]}
          accessibilityViewIsModal
        >
          <View style={styles.grip} />
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const useStyles = createStyles(({ color }) => ({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: color.sheetBackdrop },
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
