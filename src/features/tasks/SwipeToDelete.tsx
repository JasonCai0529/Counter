import { forwardRef, type ReactNode } from 'react';
import { Pressable } from 'react-native';
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';

import { Text } from '../../shared/components/Text';
import { createStyles } from '../../shared/theme';

const ACTION_WIDTH = 88;

/**
 * Swipe left on a row to reveal Delete, as in Mail and Reminders. Tapping
 * Delete asks the owner what to do; the row springs back if they cancel.
 * VoiceOver reaches the same action through the row's own actions menu.
 */
export const SwipeToDelete = forwardRef<
  SwipeableMethods,
  {
    children: ReactNode;
    onDelete: () => void;
    onOpen?: () => void;
    testID?: string;
  }
>(function SwipeToDelete({ children, onDelete, onOpen, testID }, ref) {
  const styles = useStyles();
  return (
    <ReanimatedSwipeable
      ref={ref}
      friction={1.6}
      rightThreshold={ACTION_WIDTH / 2}
      overshootRight={false}
      onSwipeableWillOpen={onOpen}
      childrenContainerStyle={styles.row}
      renderRightActions={(_progress, _translation, methods) => (
        <Pressable
          testID={testID}
          onPress={() => {
            methods.close();
            onDelete();
          }}
          accessibilityRole="button"
          accessibilityLabel="Delete"
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}
        >
          <Text style={styles.label}>Delete</Text>
        </Pressable>
      )}
    >
      {children}
    </ReanimatedSwipeable>
  );
});

const useStyles = createStyles(({ color }) => ({
  // The row covers the action until it slides away.
  row: { backgroundColor: color.white },
  action: {
    width: ACTION_WIDTH,
    backgroundColor: color.destructive,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.85 },
  label: { color: color.white, fontSize: 16, fontWeight: '700' },
}));
