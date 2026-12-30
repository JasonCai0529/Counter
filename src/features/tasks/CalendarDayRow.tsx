import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Icon, type IconName } from '../../shared/components';
import { Text } from '../../shared/components/Text';
import { createStyles, space, useTheme } from '../../shared/theme';

/**
 * The row Earlier days and Upcoming share: a calendar page, the day's name
 * with its status on the same line, and the day's tasks below. Every page is
 * the same width, so the dates line up down the list.
 */
export function CalendarDayRow({
  leaf,
  title,
  status,
  detail,
  icon,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  testID,
}: {
  leaf: ReactNode;
  title: string;
  status?: string;
  detail?: string;
  icon: IconName;
  onPress: () => void;
  accessibilityLabel: string;
  accessibilityHint?: string;
  testID?: string;
}) {
  const styles = useStyles();
  const { color } = useTheme();
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      style={({ pressed }) => pressed && { backgroundColor: color.pressed }}
    >
      <View style={styles.row}>
        {leaf}
        <View style={styles.text}>
          <View style={styles.titleLine}>
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
            {status ? (
              <Text style={styles.status} numberOfLines={1}>
                {status}
              </Text>
            ) : null}
          </View>
          {detail ? (
            <Text style={styles.detail} numberOfLines={2}>
              {detail}
            </Text>
          ) : null}
        </View>
        <Icon name={icon} size={18} tint={color.textMuted} />
      </View>
    </Pressable>
  );
}

const useStyles = createStyles(({ color, type }) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.sm,
    paddingLeft: space.md,
    paddingRight: space.sm,
  },
  text: { flex: 1, gap: 3 },
  titleLine: { flexDirection: 'row', alignItems: 'baseline', gap: space.xs },
  title: { flex: 1, fontSize: 17, fontWeight: '600', color: color.textPrimary },
  status: { ...type.secondary, fontVariant: ['tabular-nums'] },
  detail: { ...type.secondary, fontSize: 14, lineHeight: 19 },
}));
