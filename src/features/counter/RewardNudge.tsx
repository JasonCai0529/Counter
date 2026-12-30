import { forwardRef, useImperativeHandle, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../../shared/components/Text';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';

import { Icon } from '../../shared/components';
import { createStyles, space, useTheme } from '../../shared/theme';

/** Sits above the History/Statistics/Reward links so they stay reachable. */
const LINKS_CLEARANCE = 52;

export type RewardNudgeHandle = { show: () => void; hide: () => void };

/**
 * Offered once per Counter, right after its first CEREMONY without a personal
 * reward — the moment the feature means something (docs/03: introduce reward
 * contextually, never in creation).
 */
export const RewardNudge = forwardRef<
  RewardNudgeHandle,
  { target: string; bottomInset: number; onAdd: () => void }
>(function RewardNudge({ target, bottomInset, onAdd }, ref) {
  const styles = useStyles();
  const { color } = useTheme();
  const [visible, setVisible] = useState(false);
  useImperativeHandle(ref, () => ({ show: () => setVisible(true), hide: () => setVisible(false) }), []);
  if (!visible) return null;
  return (
    <Animated.View
      entering={FadeInDown.duration(320)}
      exiting={FadeOutDown.duration(200)}
      style={[styles.card, { bottom: bottomInset + LINKS_CLEARANCE }]}
      accessibilityViewIsModal={false}
    >
      <View style={styles.badge}>
        <Icon name="gift" size={22} tint={color.onAccent} />
      </View>
      <View style={styles.copy}>
        <Text style={styles.title}>Make this moment yours</Text>
        <Text style={styles.body}>
          Add a video or sound that plays every time you reach {target}.
        </Text>
        <Pressable
          onPress={() => {
            setVisible(false);
            onAdd();
          }}
          style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
          accessibilityRole="button"
          accessibilityLabel="Add a reward clip"
          testID="reward-nudge-add"
        >
          <Text style={styles.actionText}>Add a reward clip</Text>
        </Pressable>
      </View>
      <Pressable
        onPress={() => setVisible(false)}
        hitSlop={10}
        style={styles.close}
        accessibilityRole="button"
        accessibilityLabel="Not now"
      >
        <Icon name="close" size={18} tint={color.textSecondary} />
      </Pressable>
    </Animated.View>
  );
});

const useStyles = createStyles(({ color }) => ({
  card: {
    position: 'absolute',
    left: space.md,
    right: space.md,
    zIndex: 5,
    flexDirection: 'row',
    gap: space.sm,
    padding: space.md,
    borderRadius: 20,
    backgroundColor: color.white,
    borderWidth: 1,
    borderColor: color.surface,
    shadowColor: color.scrim,
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
  },
  badge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: color.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: { flex: 1, gap: 4 },
  title: { color: color.textPrimary, fontSize: 16, fontWeight: '700' },
  body: { color: color.textSecondary, fontSize: 14, lineHeight: 19 },
  action: {
    alignSelf: 'flex-start',
    marginTop: space.xs,
    minHeight: 36,
    paddingHorizontal: space.md,
    borderRadius: 999,
    backgroundColor: color.accent,
    justifyContent: 'center',
  },
  actionPressed: { opacity: 0.85 },
  actionText: { color: color.onAccent, fontSize: 14, fontWeight: '700' },
  close: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
}));
