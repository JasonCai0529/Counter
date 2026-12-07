import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '../../shared/components/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Counter } from '../../domain/counter/types';
import { type CalendarDate, minDate } from '../../domain/period/calendarDate';
import { dayHeading, dayPhrase } from '../../domain/period/format';
import type { ProgressEntry } from '../../domain/progress/types';
import { NOTE_MAX, normalizeNote, parseAmount } from '../../domain/progress/rules';
import {
  DayField,
  DurationField,
  type DurationParts,
  PrimaryButton,
  TextButton,
  TextField,
} from '../../shared/components';
import { minutesFromParts, partsFromMinutes } from '../../shared/formatting/duration';
import { formatClock } from '../../shared/formatting/time';
import { color, radius, space, type } from '../../shared/theme';

export type EntryChanges = { value?: number; note?: string | null; localDate?: CalendarDate };

/**
 * Correcting one entry (D-037): its amount and note (Amount Counters) and the
 * day it belongs to. Deleting stays one tap away, behind its confirmation.
 * A Tap entry is always +1, so for those only the day can change.
 */
export function EntrySheet({
  counter,
  entry,
  today,
  busy,
  error,
  onCancel,
  onSave,
  onDelete,
}: {
  counter: Counter;
  entry: ProgressEntry;
  today: CalendarDate;
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onSave: (changes: EntryChanges) => void;
  onDelete: () => void;
}) {
  const insets = useSafeAreaInsets();
  const tap = counter.mode === 'tap';
  const oneGo = counter.goal === 'single';
  const [amount, setAmount] = useState(String(entry.value));
  /** A timer's session, edited as hours and minutes. */
  const timed = counter.measure === 'time';
  const [time, setTime] = useState<DurationParts>(() => partsFromMinutes(entry.value));
  const [note, setNote] = useState(entry.note ?? '');
  const [day, setDay] = useState<CalendarDate>(entry.localDate);
  const [localError, setLocalError] = useState<string | null>(null);

  const typed = timed ? minutesFromParts(time.hours, time.minutes) : null;
  const parsed = timed
    ? typed != null
      ? ({ ok: true, value: typed } as const)
      : ({ ok: false, error: 'Enter how long, in hours and minutes.' } as const)
    : parseAmount(amount);
  // A timed session keeps its seconds unless the minutes were actually changed.
  const original = timed ? Math.round(entry.value) : entry.value;
  const noteNorm = normalizeNote(note);
  const changes: EntryChanges = {};
  if (!tap && parsed.ok && parsed.value !== original) changes.value = parsed.value;
  if (!tap && noteNorm.ok && noteNorm.value !== entry.note) changes.note = noteNorm.value;
  if (day !== entry.localDate) changes.localDate = day;
  const dirty = Object.keys(changes).length > 0;
  const valid = tap || (parsed.ok && noteNorm.ok);

  const save = () => {
    if (!tap && !parsed.ok) return setLocalError(parsed.error);
    if (!tap && !noteNorm.ok) return setLocalError(noteNorm.error);
    onSave(changes);
  };

  const shown = localError ?? error;
  const when = `${dayPhrase(entry.localDate, today)} at ${formatClock(entry.loggedAt)}`;
  const moveLine =
    day !== entry.localDate
      ? `Moves to ${dayHeading(day, today)}${
          day === today ? '' : `, at ${formatClock(entry.loggedAt)}`
        }.`
      : null;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onCancel}>
      <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onCancel}
          accessibilityLabel="Cancel"
          accessibilityRole="button"
        />
        <View
          style={[styles.sheet, { paddingBottom: insets.bottom + space.md }]}
          accessibilityViewIsModal
        >
          <View style={styles.grip} />
          <View style={styles.headRow}>
            <View style={styles.headText}>
              <Text style={type.pageTitle} accessibilityRole="header">
                {counter.measure === 'check'
                  ? 'Completed'
                  : tap
                    ? 'One tap'
                    : timed
                      ? 'Edit session'
                      : oneGo
                        ? 'Edit attempt'
                        : 'Edit entry'}
              </Text>
              <Text style={styles.when}>{`Logged ${when}`}</Text>
            </View>
            <TextButton label="Cancel" onPress={onCancel} tone="subtle" />
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.body}
            bounces={false}
          >
            {counter.measure === 'check' ? (
              <View style={styles.amountBlock}>
                <Text style={styles.hint}>
                  Done is done: there’s nothing to change. You can move it to another day.
                </Text>
              </View>
            ) : tap ? (
              <View style={styles.amountBlock}>
                <Text style={styles.amount}>+1</Text>
                {counter.unit ? <Text style={styles.unit}>{counter.unit}</Text> : null}
                <Text style={styles.hint}>
                  A tap always counts as one. You can move it to another day.
                </Text>
              </View>
            ) : timed ? (
              <View style={styles.amountBlock}>
                <DurationField
                  value={time}
                  onChange={(t) => {
                    setTime(t);
                    setLocalError(null);
                  }}
                  testID="entry-time-input"
                />
              </View>
            ) : (
              <View style={styles.amountBlock}>
                <TextInput
                  testID="entry-amount-input"
                  value={amount}
                  onChangeText={(t) => {
                    setAmount(t);
                    setLocalError(null);
                  }}
                  keyboardType="decimal-pad"
                  selectTextOnFocus
                  placeholder="0"
                  placeholderTextColor={color.textMuted}
                  selectionColor={color.accent}
                  accessibilityLabel={`${oneGo ? 'Attempt' : 'Amount'}${counter.unit ? ` in ${counter.unit}` : ''}`}
                  style={styles.amount}
                  maxLength={12}
                />
                {counter.unit ? <Text style={styles.unit}>{counter.unit}</Text> : null}
              </View>
            )}

            <View style={styles.dayBlock}>
              <DayField
                label="Day"
                value={day}
                min={minDate(counter.anchorDate, entry.localDate)}
                max={today}
                onChange={(d) => {
                  setDay(d);
                  setLocalError(null);
                }}
                testID="entry-day"
              />
              {moveLine ? (
                <Text style={styles.move} accessibilityLiveRegion="polite">
                  {moveLine}
                </Text>
              ) : null}
            </View>

            {!tap ? (
              <TextField
                label="Note (optional)"
                value={note}
                onChangeText={(t) => {
                  setNote(t.slice(0, NOTE_MAX));
                  setLocalError(null);
                }}
                placeholder="What was this?"
                maxLength={NOTE_MAX}
                maxLengthCounter={NOTE_MAX}
                returnKeyType="done"
                testID="entry-note-input"
              />
            ) : null}

            {shown ? (
              <Text style={styles.error} accessibilityLiveRegion="assertive">
                {shown}
              </Text>
            ) : null}
          </ScrollView>

          <PrimaryButton
            label="Save changes"
            onPress={save}
            disabled={!dirty || !valid}
            busy={busy}
            testID="entry-save"
          />
          <View style={styles.deleteRow}>
            <TextButton
              label="Delete entry"
              tone="destructive"
              onPress={onDelete}
              disabled={busy}
              testID="entry-delete"
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(8,32,21,0.45)' },
  sheet: {
    backgroundColor: color.background,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingHorizontal: space.lg,
    paddingTop: space.xs,
    gap: space.md,
    maxHeight: '92%',
  },
  grip: {
    alignSelf: 'center',
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: color.surface,
    marginBottom: space.xxs,
  },
  headRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: space.sm,
  },
  headText: { flex: 1, gap: 2 },
  when: { ...type.secondary, fontSize: 15 },
  body: { gap: space.lg, paddingBottom: space.xs },
  amountBlock: { alignItems: 'center', paddingVertical: space.xs, gap: space.xxs },
  amount: {
    fontSize: 64,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    color: color.textPrimary,
    textAlign: 'center',
    minWidth: 160,
    padding: 0,
  },
  unit: { ...type.secondary, fontSize: 17, marginTop: -2 },
  hint: { ...type.caption, fontWeight: '500', textAlign: 'center', marginTop: space.xs },
  dayBlock: { gap: 2 },
  move: { ...type.caption, color: color.textPrimary, fontSize: 14, fontWeight: '600' },
  error: { ...type.caption, color: color.destructive, textAlign: 'center', fontSize: 14 },
  deleteRow: { alignItems: 'center', marginTop: -space.xs },
});
