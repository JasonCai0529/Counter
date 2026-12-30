import { useRef } from 'react';
import { View } from 'react-native';
import { Text, TextInput } from './Text';

import { createStyles, radius, space, useTheme } from '../theme';

export type DurationParts = { hours: string; minutes: string };

const digits = (t: string) => t.replace(/[^0-9]/g, '');

/**
 * Hours and minutes, typed: how a timer's time is entered by hand (a target,
 * a forgotten session, a correction). `large` is the sheet's hero number;
 * `field` sits in a form.
 */
export function DurationField({
  value,
  onChange,
  size = 'large',
  autoFocus,
  testID,
  label = 'Duration',
}: {
  value: DurationParts;
  onChange: (next: DurationParts) => void;
  size?: 'large' | 'field';
  autoFocus?: boolean;
  testID?: string;
  label?: string;
}) {
  const styles = useStyles();
  const { color } = useTheme();
  const minutesRef = useRef<TextInput>(null);
  const large = size === 'large';
  return (
    <View style={[styles.row, !large && styles.rowField]} testID={testID}>
      <View style={[styles.part, !large && styles.partField]}>
        <TextInput
          testID={testID ? `${testID}-hours` : undefined}
          value={value.hours}
          onChangeText={(t) => {
            const h = digits(t).slice(0, 3);
            onChange({ ...value, hours: h });
            // Two digits of hours is plenty: move on to minutes.
            if (h.length >= 2) minutesRef.current?.focus();
          }}
          keyboardType="number-pad"
          autoFocus={autoFocus}
          selectTextOnFocus
          placeholder="0"
          placeholderTextColor={color.textMuted}
          selectionColor={color.accent}
          accessibilityLabel={`${label}, hours`}
          style={[styles.input, large ? styles.inputLarge : styles.inputField]}
          maxLength={3}
        />
        <Text style={[styles.suffix, large && styles.suffixLarge]}>h</Text>
      </View>
      <View style={[styles.part, !large && styles.partField]}>
        <TextInput
          ref={minutesRef}
          testID={testID ? `${testID}-minutes` : undefined}
          value={value.minutes}
          onChangeText={(t) => onChange({ ...value, minutes: digits(t).slice(0, 4) })}
          keyboardType="number-pad"
          selectTextOnFocus
          placeholder="0"
          placeholderTextColor={color.textMuted}
          selectionColor={color.accent}
          accessibilityLabel={`${label}, minutes`}
          style={[styles.input, large ? styles.inputLarge : styles.inputField]}
          maxLength={4}
        />
        <Text style={[styles.suffix, large && styles.suffixLarge]}>m</Text>
      </View>
    </View>
  );
}

const useStyles = createStyles(({ color }) => ({
  row: { flexDirection: 'row', justifyContent: 'center', alignItems: 'baseline', gap: space.lg },
  rowField: { justifyContent: 'flex-start', gap: space.sm },
  part: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  partField: {
    flex: 1,
    backgroundColor: color.field,
    borderRadius: radius.control,
    paddingHorizontal: space.md,
    minHeight: 52,
    alignItems: 'center',
  },
  input: {
    fontVariant: ['tabular-nums'],
    color: color.textPrimary,
    textAlign: 'right',
    padding: 0,
  },
  inputLarge: { fontSize: 64, fontWeight: '800', minWidth: 48 },
  inputField: { fontSize: 20, fontWeight: '600', flex: 1, textAlign: 'left' },
  suffix: { color: color.textSecondary, fontSize: 17, fontWeight: '700' },
  suffixLarge: { fontSize: 28 },
}));
