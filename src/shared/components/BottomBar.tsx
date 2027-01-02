import type { ReactNode } from 'react';
import { Pressable, type StyleProp, View, type ViewStyle } from 'react-native';

import { createStyles, radius, space, useTheme } from '../theme';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

/** A screen's ways onward, in one white bar at its foot: Dashboard and Counter. */
export function BottomBar({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useStyles();
  return <View style={[styles.bar, style]}>{children}</View>;
}

/** One item of the bar: an icon over its name. */
export function BarLink({
  icon,
  label,
  count = 0,
  dot = false,
  onPress,
  accessibilityLabel = label,
  accessibilityHint,
  testID,
}: {
  icon: IconName;
  label: string;
  /** Shown as a small badge on the icon when there is something inside. */
  count?: number;
  /** A small mark on the icon: this has been set up. */
  dot?: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
}) {
  const styles = useStyles();
  const { color } = useTheme();
  return (
    <Pressable
      style={({ pressed }) => [styles.item, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={count > 0 ? `${accessibilityLabel}, ${count}` : accessibilityLabel}
      accessibilityHint={accessibilityHint}
      testID={testID}
    >
      <View>
        <Icon name={icon} size={19} tint={color.accent} strokeWidth={2} />
        {count > 0 ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText} maxFontSizeMultiplier={1}>
              {count > 99 ? '99+' : count}
            </Text>
          </View>
        ) : null}
        {dot ? <View style={styles.dot} /> : null}
      </View>
      <Text style={styles.label} maxFontSizeMultiplier={1.1}>
        {label}
      </Text>
    </Pressable>
  );
}

const PAD = space.xxs;

const useStyles = createStyles(({ color, progress }) => ({
  bar: {
    flexDirection: 'row',
    padding: PAD,
    borderRadius: radius.control + PAD,
    backgroundColor: color.white,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    minHeight: 48,
    paddingVertical: 5,
    borderRadius: radius.control,
  },
  pressed: { backgroundColor: color.pressed },
  label: { color: color.accent, fontSize: 13, fontWeight: '700' },
  badge: {
    position: 'absolute',
    top: -5,
    left: 13,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: 8,
    backgroundColor: color.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: color.onAccent, fontSize: 10, fontWeight: '800' },
  dot: {
    position: 'absolute',
    top: -1,
    right: -4,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: progress.textAt(1),
  },
}));
