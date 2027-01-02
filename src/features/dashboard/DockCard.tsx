import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Icon, type IconName, ScalePressable } from '../../shared/components';
import { Text } from '../../shared/components/Text';
import { createStyles, radius, space, useTheme } from '../../shared/theme';

/** One row of the Dashboard's fixed group: a picture, a title, one line, and where it leads. */
export function DockCard({
  leading,
  title,
  line,
  highlight = false,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  testID,
}: {
  leading: ReactNode;
  title: string;
  line: string;
  /** The line is good news: everything is done. */
  highlight?: boolean;
  onPress: () => void;
  accessibilityLabel: string;
  accessibilityHint: string;
  testID: string;
}) {
  const styles = useStyles();
  const { color } = useTheme();
  return (
    <ScalePressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      style={styles.card}
    >
      {leading}
      <View style={styles.text}>
        <Text style={styles.title}>{title}</Text>
        <Text style={[styles.line, highlight && styles.highlight]} numberOfLines={1}>
          {line}
        </Text>
      </View>
      <Icon name="chevronRight" size={18} tint={color.textMuted} />
    </ScalePressable>
  );
}

/** An icon on a soft accent circle, for a DockCard's picture. */
export function DockIcon({ name }: { name: IconName }) {
  const styles = useStyles();
  const { color } = useTheme();
  return (
    <View style={styles.icon}>
      <Icon name={name} size={18} tint={color.accent} />
    </View>
  );
}

const ICON = 34;

const useStyles = createStyles(({ color, type }) => ({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 64,
    paddingHorizontal: space.md,
    borderRadius: radius.card,
    backgroundColor: color.white,
  },
  text: { flex: 1, minWidth: 0, gap: 2 },
  title: { ...type.counterTitle },
  line: { ...type.caption },
  highlight: { color: color.accent, fontWeight: '800' },
  icon: {
    width: ICON,
    height: ICON,
    borderRadius: ICON / 2,
    backgroundColor: color.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
