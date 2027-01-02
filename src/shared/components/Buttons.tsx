import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from './Text';

import { createStyles, HIT, radius, space, useTheme } from '../theme';
import { Icon, type IconName } from './Icon';

type ButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function PrimaryButton({
  label,
  onPress,
  disabled,
  busy,
  accessibilityHint,
  style,
  testID,
}: ButtonProps) {
  const styles = useStyles();
  const { color } = useTheme();
  const off = disabled || busy;
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      style={({ pressed }) => [
        styles.primary,
        off && styles.disabled,
        pressed && styles.primaryPressed,
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={color.onAccent} />
      ) : (
        <Text style={styles.primaryText}>{label}</Text>
      )}
    </Pressable>
  );
}

export function SecondaryButton({
  label,
  onPress,
  disabled,
  busy,
  accessibilityHint,
  style,
  testID,
  tone = 'default',
}: ButtonProps & { tone?: 'default' | 'destructive' }) {
  const styles = useStyles();
  const { color } = useTheme();
  const off = disabled || busy;
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      style={({ pressed }) => [
        styles.secondary,
        off && styles.disabled,
        pressed && styles.secondaryPressed,
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={color.accent} />
      ) : (
        <Text
          style={[styles.secondaryText, tone === 'destructive' && { color: color.destructive }]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export function TextButton({
  label,
  onPress,
  disabled,
  tone = 'accent',
  accessibilityLabel,
  testID,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: 'accent' | 'subtle' | 'destructive';
  accessibilityLabel?: string;
  testID?: string;
}) {
  const styles = useStyles();
  const { color } = useTheme();
  const tint =
    tone === 'accent'
      ? color.accent
      : tone === 'destructive'
        ? color.destructive
        : color.textSecondary;
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        styles.text,
        pressed && { opacity: 0.55 },
        disabled && styles.disabled,
      ]}
    >
      <Text style={[styles.textLabel, { color: tint }]}>{label}</Text>
    </Pressable>
  );
}

export function IconButton({
  icon,
  onPress,
  accessibilityLabel,
  tint,
  soft = false,
  disabled,
  testID,
  children,
}: {
  icon: IconName;
  onPress: () => void;
  accessibilityLabel: string;
  tint?: string;
  /** Sits on a soft accent circle: a screen's one main action. */
  soft?: boolean;
  disabled?: boolean;
  testID?: string;
  children?: ReactNode;
}) {
  const styles = useStyles();
  const { color } = useTheme();
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.icon,
        soft && styles.iconSoft,
        pressed && (soft ? styles.iconSoftPressed : { backgroundColor: color.pressed }),
        disabled && styles.disabled,
      ]}
    >
      <View>
        <Icon name={icon} tint={tint} />
        {children}
      </View>
    </Pressable>
  );
}

const useStyles = createStyles(({ color, type }) => ({
  primary: {
    minHeight: 54,
    borderRadius: radius.control,
    backgroundColor: color.accent,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.lg,
  },
  primaryPressed: { opacity: 0.85 },
  primaryText: { ...type.button, color: color.onAccent },
  secondary: {
    minHeight: 50,
    borderRadius: radius.control,
    backgroundColor: color.field,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.lg,
  },
  secondaryPressed: { backgroundColor: color.surface },
  secondaryText: { ...type.button, color: color.accent },
  disabled: { opacity: 0.4 },
  text: { minHeight: HIT, justifyContent: 'center', paddingHorizontal: space.xxs },
  textLabel: { fontSize: 17, fontWeight: '600' },
  icon: {
    width: HIT,
    height: HIT,
    borderRadius: HIT / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconSoft: { backgroundColor: color.accentSoft },
  iconSoftPressed: { opacity: 0.6 },
}));
