import { forwardRef } from 'react';
import { View, type TextInputProps } from 'react-native';
import { Text, TextInput } from './Text';

import { createStyles, radius, space, useTheme } from '../theme';

type FieldProps = TextInputProps & {
  label?: string;
  hint?: string;
  error?: string | null;
  /** Shows "12/160" under the field. */
  maxLengthCounter?: number;
};

export const TextField = forwardRef<TextInput, FieldProps>(function TextField(
  { label, hint, error, maxLengthCounter, style, value, ...rest },
  ref,
) {
  const styles = useStyles();
  const { color } = useTheme();
  return (
    <View style={styles.wrap}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput
        ref={ref}
        value={value}
        placeholderTextColor={color.textMuted}
        selectionColor={color.accent}
        accessibilityLabel={rest.accessibilityLabel ?? label}
        accessibilityHint={error ?? hint}
        style={[styles.input, error ? styles.inputError : null, style]}
        {...rest}
      />
      <View style={styles.footer}>
        {error ? (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : hint ? (
          <Text style={styles.hint}>{hint}</Text>
        ) : (
          <View />
        )}
        {maxLengthCounter != null ? (
          <Text style={styles.counter}>
            {value?.length ?? 0}/{maxLengthCounter}
          </Text>
        ) : null}
      </View>
    </View>
  );
});

export const NumericField = forwardRef<TextInput, FieldProps>(function NumericField(props, ref) {
  const styles = useStyles();
  return (
    <TextField
      ref={ref}
      keyboardType="decimal-pad"
      inputMode="decimal"
      {...props}
      style={[styles.numeric, props.style]}
    />
  );
});

const useStyles = createStyles(({ color, type }) => ({
  wrap: { gap: space.xs },
  label: { ...type.caption, color: color.textPrimary, fontSize: 15 },
  input: {
    minHeight: 52,
    borderRadius: radius.field,
    backgroundColor: color.field,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    fontSize: 19,
    color: color.textPrimary,
  },
  inputError: { borderWidth: 1.5, borderColor: color.destructive },
  numeric: { fontSize: 26, fontWeight: '700', fontVariant: ['tabular-nums'] },
  footer: { flexDirection: 'row', justifyContent: 'space-between', minHeight: 18 },
  hint: { ...type.caption, fontWeight: '500', flex: 1 },
  error: { ...type.caption, color: color.destructive, flex: 1 },
  counter: { ...type.caption, fontWeight: '500', fontVariant: ['tabular-nums'] },
}));
