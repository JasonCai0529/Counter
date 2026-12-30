import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from './Text';

import { createStyles, radius, space, useTheme } from '../theme';
import { Icon } from './Icon';

export type ChoiceOption<T extends string> = {
  value: T;
  title: string;
  detail?: string;
  disabled?: boolean;
  /** A picture of the option, drawn for its selected state. */
  leading?: (selected: boolean) => ReactNode;
};

/** Large, one-decision-per-row options, used by the wizard and settings. */
export function ChoiceList<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: {
  options: readonly ChoiceOption<T>[];
  value: T;
  onChange: (v: T) => void;
  accessibilityLabel: string;
}) {
  const styles = useStyles();
  const { color } = useTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={styles.list}
    >
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            disabled={o.disabled}
            accessibilityRole="radio"
            accessibilityState={{ selected, disabled: !!o.disabled }}
            accessibilityLabel={o.detail ? `${o.title}. ${o.detail}` : o.title}
            style={({ pressed }) => [
              styles.option,
              selected && styles.selected,
              pressed && !selected && styles.pressed,
              o.disabled && styles.disabled,
            ]}
          >
            {o.leading?.(selected)}
            <View style={styles.text}>
              <Text style={[styles.title, selected && styles.titleSelected]}>{o.title}</Text>
              {o.detail ? <Text style={styles.detail}>{o.detail}</Text> : null}
            </View>
            <View style={[styles.mark, selected && styles.markSelected]}>
              {selected ? (
                <Icon name="check" size={16} tint={color.onAccent} strokeWidth={3} />
              ) : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Compact inline segmented control (e.g. Completed / Archived). */
export function SegmentedChoice<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  accessibilityLabel: string;
}) {
  const styles = useStyles();
  return (
    <View
      style={styles.segments}
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
    >
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={o.label}
            style={[styles.segment, selected && styles.segmentSelected]}
          >
            <Text style={[styles.segmentText, selected && styles.segmentTextSelected]}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = createStyles(({ color, type }) => ({
  list: { gap: space.sm },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 64,
    paddingHorizontal: space.md,
    paddingVertical: space.md,
    borderRadius: radius.card - 4,
    backgroundColor: color.card,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  selected: { borderColor: color.accent, backgroundColor: color.accentSelected },
  pressed: { backgroundColor: color.field },
  disabled: { opacity: 0.45 },
  text: { flex: 1, gap: 2 },
  title: { ...type.counterTitle },
  titleSelected: { color: color.accent },
  detail: { ...type.secondary, fontSize: 14, lineHeight: 19 },
  mark: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: color.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markSelected: { backgroundColor: color.accent, borderColor: color.accent },
  segments: {
    flexDirection: 'row',
    backgroundColor: color.field,
    borderRadius: radius.field + 2,
    padding: 3,
  },
  segment: {
    flex: 1,
    minHeight: 38,
    borderRadius: radius.field,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentSelected: { backgroundColor: color.white },
  segmentText: { fontSize: 15, fontWeight: '600', color: color.textSecondary },
  segmentTextSelected: { color: color.textPrimary },
}));
