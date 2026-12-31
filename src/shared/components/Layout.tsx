import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  View,
  type ScrollViewProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Text } from './Text';
import type { Edge } from 'react-native-safe-area-context';

import { SafeArea } from './SafeArea';

import { createStyles, HIT, radius, SCREEN_PADDING, space, useTheme } from '../theme';
import { Icon } from './Icon';

/** Scrollable screen body on the calm ground. */
export function Screen({
  children,
  edges = ['bottom'],
  scroll = true,
  contentStyle,
  ...rest
}: {
  children: ReactNode;
  edges?: Edge[];
  scroll?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
} & ScrollViewProps) {
  const styles = useStyles();
  return (
    <SafeArea style={styles.screen} edges={edges}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={[styles.content, contentStyle]}
          keyboardShouldPersistTaps="handled"
          {...rest}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.content, styles.fill, contentStyle]}>{children}</View>
      )}
    </SafeArea>
  );
}

export function Section({
  title,
  footer,
  children,
  style,
  action,
}: {
  title?: string;
  footer?: string;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  action?: ReactNode;
}) {
  const styles = useStyles();
  return (
    <View style={[styles.section, style]}>
      {title || action ? (
        <View style={styles.sectionHead}>
          {title ? (
            <Text style={styles.sectionTitle} accessibilityRole="header">
              {title}
            </Text>
          ) : (
            <View />
          )}
          {action}
        </View>
      ) : null}
      {children}
      {footer ? <Text style={styles.sectionFooter}>{footer}</Text> : null}
    </View>
  );
}

/** Tonal container; no drop shadow (docs/04). */
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  return <View style={[styles.card, style]}>{children}</View>;
}

/** Inset grouped list with hairline separators. */
export function Group({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  const items = (Array.isArray(children) ? children : [children]).flat().filter(Boolean);
  return (
    <View style={[styles.group, style]}>
      {items.map((child, i) => (
        <View key={i}>
          {i > 0 ? <View style={styles.separator} /> : null}
          {child}
        </View>
      ))}
    </View>
  );
}

type RowProps = {
  label: string;
  detail?: string;
  value?: string;
  onPress?: () => void;
  tone?: 'default' | 'accent' | 'destructive';
  chevron?: boolean;
  disabled?: boolean;
  accessibilityHint?: string;
  testID?: string;
  right?: ReactNode;
};

export function Row({
  label,
  detail,
  value,
  onPress,
  tone = 'default',
  chevron,
  disabled,
  accessibilityHint,
  testID,
  right,
}: RowProps) {
  const styles = useStyles();
  const { color } = useTheme();
  const labelColor =
    tone === 'destructive'
      ? color.destructive
      : tone === 'accent'
        ? color.accent
        : color.textPrimary;
  const body = (
    <View style={styles.row}>
      <View style={styles.rowText}>
        <Text style={[styles.rowLabel, { color: labelColor }]}>{label}</Text>
        {detail ? <Text style={styles.rowDetail}>{detail}</Text> : null}
      </View>
      {value ? (
        <Text style={styles.rowValue} numberOfLines={1}>
          {value}
        </Text>
      ) : null}
      {right}
      {chevron ? <Icon name="chevronRight" size={18} tint={color.textMuted} /> : null}
    </View>
  );
  if (!onPress) {
    // A row that hosts its own controls must not group them away from
    // VoiceOver; a plain informational row reads as one element.
    if (right) return body;
    return (
      <View accessible accessibilityLabel={[label, value, detail].filter(Boolean).join(', ')}>
        {body}
      </View>
    );
  }
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={[label, value].filter(Boolean).join(', ')}
      accessibilityHint={accessibilityHint ?? detail}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        pressed && { backgroundColor: color.pressed },
        disabled && { opacity: 0.45 },
      ]}
    >
      {body}
    </Pressable>
  );
}

export function SwitchRow({
  label,
  detail,
  value,
  onValueChange,
  disabled,
  testID,
}: {
  label: string;
  detail?: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
  disabled?: boolean;
  testID?: string;
}) {
  const styles = useStyles();
  const { color } = useTheme();
  return (
    <View style={styles.row}>
      <View style={styles.rowText}>
        <Text style={styles.rowLabel}>{label}</Text>
        {detail ? <Text style={styles.rowDetail}>{detail}</Text> : null}
      </View>
      <Switch
        testID={testID}
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        trackColor={{ true: color.accent }}
        accessibilityLabel={label}
      />
    </View>
  );
}

export function StatTile({
  label,
  value,
  unit,
  caption,
  tint,
  spokenValue = value,
  style,
}: {
  label: string;
  value: string;
  unit?: string;
  caption?: string;
  /** Colours the value; plain text colour without it. */
  tint?: string;
  /** What VoiceOver reads for the value, when `value` is still counting up. */
  spokenValue?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useStyles();
  return (
    <View
      style={[styles.stat, style]}
      accessible
      accessibilityLabel={`${label}: ${spokenValue}${unit ? ` ${unit}` : ''}${caption ? `. ${caption}` : ''}`}
    >
      <Text style={styles.statLabel}>{label}</Text>
      <Text
        style={[styles.statValue, tint != null && { color: tint }]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value}
        {unit ? <Text style={styles.statUnit}> {unit}</Text> : null}
      </Text>
      {caption ? <Text style={styles.statCaption}>{caption}</Text> : null}
    </View>
  );
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  const styles = useStyles();
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyTitle} accessibilityRole="header">
        {title}
      </Text>
      {body ? <Text style={styles.emptyBody}>{body}</Text> : null}
      {action}
    </View>
  );
}

export function ErrorState({
  title = 'This couldn’t load.',
  body,
  onRetry,
}: {
  title?: string;
  body?: string;
  onRetry?: () => void;
}) {
  const styles = useStyles();
  return (
    <View style={styles.empty} accessibilityLiveRegion="polite">
      <Text style={styles.emptyTitle}>{title}</Text>
      {body ? <Text style={styles.emptyBody}>{body}</Text> : null}
      {onRetry ? (
        <Pressable onPress={onRetry} accessibilityRole="button" style={styles.retry}>
          <Text style={styles.retryText}>Try again</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Quiet loading: never a fake 0 (docs/03). */
export function LoadingState({ label = 'Loading' }: { label?: string }) {
  const styles = useStyles();
  const { color } = useTheme();
  return (
    <View style={styles.loading} accessible accessibilityLabel={label}>
      <ActivityIndicator color={color.textSecondary} />
    </View>
  );
}

const useStyles = createStyles(({ color, type }) => ({
  screen: { flex: 1, backgroundColor: color.background },
  fill: { flex: 1 },
  content: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: space.md,
    paddingBottom: space.x4,
    gap: space.xxl,
  },
  section: { gap: space.sm },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 28,
  },
  sectionTitle: { ...type.sectionTitle },
  sectionFooter: {
    ...type.caption,
    fontWeight: '500',
    lineHeight: 18,
    paddingHorizontal: space.xxs,
  },
  card: { backgroundColor: color.card, borderRadius: radius.card, padding: space.lg },
  group: { backgroundColor: color.card, borderRadius: radius.card - 4, overflow: 'hidden' },
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: color.surface,
    marginLeft: space.md,
  },
  row: {
    minHeight: HIT + 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  rowText: { flex: 1, gap: 2 },
  rowLabel: { fontSize: 17, fontWeight: '500' },
  rowDetail: { ...type.caption, fontWeight: '500', lineHeight: 17 },
  rowValue: {
    fontSize: 16,
    color: color.textSecondary,
    fontVariant: ['tabular-nums'],
    maxWidth: '50%',
  },
  stat: {
    flex: 1,
    minWidth: '44%',
    backgroundColor: color.card,
    borderRadius: radius.control + 2,
    padding: space.md,
    gap: 4,
  },
  statLabel: { ...type.caption, fontWeight: '600' },
  statValue: { ...type.statNumber },
  statUnit: { fontSize: 15, fontWeight: '600', color: color.textSecondary },
  statCaption: { ...type.caption, fontWeight: '500' },
  empty: { alignItems: 'flex-start', gap: space.sm, paddingVertical: space.xl },
  emptyTitle: { ...type.sectionTitle },
  emptyBody: { ...type.secondary, fontSize: 16, lineHeight: 22 },
  retry: { minHeight: HIT, justifyContent: 'center' },
  retryText: { fontSize: 17, fontWeight: '600', color: color.accent },
  loading: { paddingVertical: space.x4, alignItems: 'center' },
}));
