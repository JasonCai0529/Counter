import { Pressable } from 'react-native';
import { Text } from '../../shared/components/Text';

import { Icon } from '../../shared/components';
import { createStyles, radius, space } from '../../shared/theme';

/** The quiet way into earlier-day logging from History (D-036). */
export function AddEarlierButton({ label, onPress }: { label: string; onPress: () => void }) {
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      testID="add-earlier"
      style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
    >
      <Icon name="plus" size={18} strokeWidth={2.4} />
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const useStyles = createStyles(({ color }) => ({
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingLeft: space.sm,
    paddingRight: space.md,
    borderRadius: radius.pill,
    backgroundColor: color.field,
  },
  pressed: { backgroundColor: color.surface },
  label: { color: color.accent, fontSize: 15, fontWeight: '700' },
}));
