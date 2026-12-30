import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '../../shared/components/Text';

import { parseAmount } from '../../domain/progress/rules';
import { remaining } from '../../domain/tasks/rules';
import type { TaskProgress } from '../../domain/tasks/types';
import {
  BottomSheet,
  SheetScrollView,
  IconButton,
  PrimaryButton,
  TextButton,
} from '../../shared/components';
import { formatDelta, formatValue } from '../../shared/formatting/numbers';
import { formatClock } from '../../shared/formatting/time';
import { createStyles, radius, space, useTheme } from '../../shared/theme';
import { taskProgressLabel } from './TaskVisuals';

const QUICK = [1, 5, 10] as const;

/**
 * Logging for a standalone task: a typed amount, a few quick steps and
 * "Finish" for the rest. Today's entries sit below, each removable.
 */
export function TaskLogSheet({
  item,
  onClose,
  onAdd,
  onDeleteEntry,
  onEdit,
}: {
  item: TaskProgress | null;
  onClose: () => void;
  onAdd: (value: number) => void;
  onDeleteEntry: (entryId: string) => void;
  onEdit: () => void;
}) {
  const styles = useStyles();
  const { color, type, progress: ramps } = useTheme();
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  if (!item) return null;

  const left = remaining(item.progress, item.task.target);
  /** Done or not (D-041): one Complete, and the completion to take back. */
  const check = item.task.checkoff;
  const unit = item.task.unit;
  const add = (value: number) => {
    onAdd(value);
    setAmount('');
    setError(null);
  };
  const submit = () => {
    const v = parseAmount(amount);
    if (!v.ok) return setError(v.error);
    add(v.value);
  };

  return (
    <BottomSheet onDismiss={onClose} dismissLabel="Close" gap={space.sm}>
      <View style={styles.head}>
        <View style={styles.headText}>
          <Text style={type.pageTitle} accessibilityRole="header" numberOfLines={2}>
            {item.task.title}
          </Text>
          <Text style={styles.progress} accessibilityLiveRegion="polite">
            {check
              ? taskProgressLabel(item)
              : item.done
                ? `Done · ${taskProgressLabel(item)}`
                : taskProgressLabel(item)}
          </Text>
        </View>
        <TextButton label="Done" onPress={onClose} />
      </View>
      <View style={styles.bar}>
        <View
          style={[
            styles.fill,
            { width: `${item.fraction * 100}%`, backgroundColor: ramps.at(item.fraction) },
          ]}
        />
      </View>

      <SheetScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.body}
        bounces={false}
      >
        {check ? (
          item.done ? null : (
            <PrimaryButton label="Complete" onPress={() => add(1)} testID="task-complete" />
          )
        ) : (
          <>
            <View style={styles.amountRow}>
              <TextInput
                testID="task-amount-input"
                value={amount}
                onChangeText={(t) => {
                  setAmount(t);
                  setError(null);
                }}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={color.textMuted}
                selectionColor={color.accent}
                accessibilityLabel={`Amount${unit ? ` in ${unit}` : ''}`}
                style={styles.amount}
                maxLength={12}
                returnKeyType="done"
                onSubmitEditing={submit}
              />
              {unit ? <Text style={styles.unit}>{unit}</Text> : null}
            </View>
            {error ? (
              <Text style={styles.error} accessibilityLiveRegion="assertive">
                {error}
              </Text>
            ) : null}
            <PrimaryButton
              label="Add"
              onPress={submit}
              disabled={amount.trim() === ''}
              testID="task-amount-submit"
            />
            <View style={styles.chips}>
              {QUICK.map((q) => (
                <Chip key={q} label={`+${q}`} onPress={() => add(q)} a11y={`Add ${q}`} />
              ))}
              {left > 0 ? (
                <Chip
                  label={`Finish · ${formatValue(left)}`}
                  onPress={() => add(left)}
                  a11y={`Finish: add the remaining ${formatValue(left)}`}
                  strong
                  testID="task-finish"
                />
              ) : null}
            </View>
          </>
        )}

        {item.entries.length > 0 ? (
          <View style={styles.entries}>
            <Text style={styles.entriesTitle} accessibilityRole="header">
              Today
            </Text>
            {item.entries.map((e) => (
              <View key={e.id} style={styles.entry}>
                <Text style={styles.entryValue}>
                  {check ? 'Completed' : formatDelta(e.value, unit)}
                </Text>
                <Text style={styles.entryTime}>{formatClock(e.loggedAt)}</Text>
                <IconButton
                  icon="close"
                  tint={color.textSecondary}
                  onPress={() => onDeleteEntry(e.id)}
                  accessibilityLabel={
                    check
                      ? `Mark as not done (completed at ${formatClock(e.loggedAt)})`
                      : `Delete ${formatDelta(e.value, unit)} at ${formatClock(e.loggedAt)}`
                  }
                />
              </View>
            ))}
          </View>
        ) : null}
        <TextButton label="Edit task" onPress={onEdit} tone="subtle" testID="task-edit" />
      </SheetScrollView>
    </BottomSheet>
  );
}

function Chip({
  label,
  onPress,
  a11y,
  strong,
  testID,
}: {
  label: string;
  onPress: () => void;
  a11y: string;
  strong?: boolean;
  testID?: string;
}) {
  const styles = useStyles();
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      style={({ pressed }) => [
        styles.chip,
        strong && styles.chipStrong,
        pressed && { opacity: 0.7 },
      ]}
    >
      <Text style={[styles.chipText, strong && styles.chipTextStrong]}>{label}</Text>
    </Pressable>
  );
}

const useStyles = createStyles(({ color, type, progress: ramps }) => ({
  head: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: space.sm,
  },
  headText: { flex: 1, gap: 2 },
  progress: { ...type.secondary, fontVariant: ['tabular-nums'] },
  bar: { height: 8, borderRadius: 4, backgroundColor: ramps.track, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
  body: { gap: space.md, paddingTop: space.sm, paddingBottom: space.md },
  amountRow: { alignItems: 'center' },
  amount: {
    fontSize: 56,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    color: color.textPrimary,
    textAlign: 'center',
    minWidth: 140,
    padding: 0,
  },
  unit: { ...type.secondary, fontSize: 17, marginTop: -2 },
  error: { ...type.caption, color: color.destructive, textAlign: 'center', fontSize: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, justifyContent: 'center' },
  chip: {
    minHeight: 40,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    backgroundColor: color.field,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipStrong: { backgroundColor: color.accentSoft },
  chipText: { fontSize: 15, fontWeight: '700', color: color.accent, fontVariant: ['tabular-nums'] },
  chipTextStrong: { color: color.accent },
  entries: { gap: 0, marginTop: space.xs },
  entriesTitle: {
    ...type.caption,
    color: color.textPrimary,
    fontSize: 15,
    marginBottom: space.xxs,
  },
  entry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 44,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: color.border,
  },
  entryValue: { ...type.bodyStrong, fontVariant: ['tabular-nums'], flex: 1 },
  entryTime: { ...type.caption, fontWeight: '500', fontVariant: ['tabular-nums'] },
}));
