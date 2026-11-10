import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { RecentPeriod } from '../../../data/queries/readModels';
import { PAST_TAPS_MAX } from '../../../data/repositories/progressRepository';
import { combineMeasure, type Counter } from '../../../domain/counter/types';
import { addDays, type CalendarDate } from '../../../domain/period/calendarDate';
import { dayHeading, weekdayShort, windowRange } from '../../../domain/period/format';
import { lastDateOf } from '../../../domain/period/periods';
import { NOTE_MAX, normalizeNote, parseAmount } from '../../../domain/progress/rules';
import { Icon, PrimaryButton, TextButton, TextField } from '../../../shared/components';
import { formatValue } from '../../../shared/formatting/numbers';
import { parseYMD } from '../../../domain/period/calendarDate';
import { color, radius, space, type } from '../../../shared/theme';

export type PastSubmission = { localDate: CalendarDate; value: number; note: string | null };

/** Every day of a past window, oldest first. */
function daysOf(period: RecentPeriod): CalendarDate[] {
  const last = lastDateOf(period.window) ?? period.window.start;
  const out: CalendarDate[] = [];
  for (let d = period.window.start; d <= last; d = addDays(d, 1)) out.push(d);
  return out;
}

/**
 * Progress for an earlier day, opened from a ring in the recent-periods strip
 * (D-036). It never animates the main ring: the past fills quietly and the
 * strip shows it. Weekly and monthly periods ask which day it was.
 */
export function PastEntrySheet({
  period,
  counter,
  today,
  busy,
  error,
  onCancel,
  onSubmit,
}: {
  period: RecentPeriod;
  counter: Counter;
  today: CalendarDate;
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onSubmit: (s: PastSubmission) => void;
}) {
  const insets = useSafeAreaInsets();
  const tap = counter.mode === 'tap';
  const oneGo = counter.goal === 'single';
  const days = daysOf(period);
  const [day, setDay] = useState<CalendarDate>(days[days.length - 1]!);
  const [amount, setAmount] = useState(tap ? '1' : '');
  const [note, setNote] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const unit = counter.unit ? ` ${counter.unit}` : '';
  const target = counter.target;
  const daily = counter.period === 'daily';
  const dayName = dayHeading(day, today);
  const where = daily ? dayName : `the week of ${windowRange(period.window)}`;

  const parsed = parseAmount(amount);
  const value = parsed.ok ? parsed.value : null;
  const tapOk = value != null && Number.isInteger(value) && value <= PAST_TAPS_MAX;
  const valid = tap ? tapOk : value != null;
  const after = valid ? combineMeasure(counter.goal, period.total, value!) : null;

  const measureLine = (n: number) =>
    `${oneGo ? 'best attempt ' : ''}${formatValue(n)}${target != null ? ` of ${formatValue(target)}` : ''}${unit}`;
  const preview =
    after == null
      ? null
      : target != null && period.total < target && after >= target
        ? `${daily ? dayName : 'That ' + (counter.period === 'weekly' ? 'week' : 'month')} reaches its target: ${measureLine(after)}.`
        : after === period.total
          ? `${daily ? dayName : 'That period'} stays at ${measureLine(after)}.`
          : `${daily ? dayName : 'That period'} becomes ${measureLine(after)}.`;

  const step = (d: number) => {
    const n = Math.min(PAST_TAPS_MAX, Math.max(1, (value != null ? Math.round(value) : 0) + d));
    setAmount(String(n));
    setLocalError(null);
  };

  const submit = () => {
    if (!parsed.ok) return setLocalError(parsed.error);
    if (tap && !tapOk) return setLocalError(`Enter a whole number of taps from 1 to ${PAST_TAPS_MAX}.`);
    const n = normalizeNote(note);
    if (!n.ok) return setLocalError(n.error);
    onSubmit({ localDate: day, value: parsed.value, note: tap ? null : n.value });
  };

  const shown = localError ?? error;
  const label = `Add to ${daily ? dayName : shortDay(day)}`;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onCancel}>
      <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} accessibilityLabel="Cancel" accessibilityRole="button" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + space.md }]} accessibilityViewIsModal>
          <View style={styles.grip} />
          <View style={styles.headRow}>
            <View style={styles.headText}>
              <Text style={type.pageTitle} accessibilityRole="header" numberOfLines={1}>
                {daily ? dayName : windowRange(period.window)}
              </Text>
              <Text style={styles.sofar} testID="past-sofar">
                {period.total > 0 ? `So far: ${measureLine(period.total)}` : `Nothing logged for ${where} yet`}
              </Text>
            </View>
            <TextButton label="Cancel" onPress={onCancel} tone="subtle" />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body} bounces={false}>
            {!daily ? (
              <View style={styles.daysBlock}>
                <Text style={styles.fieldLabel}>Which day?</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.days}>
                  {days.map((d) => {
                    const on = d === day;
                    return (
                      <Pressable
                        key={d}
                        onPress={() => setDay(d)}
                        style={[styles.dayChip, on && styles.dayChipOn]}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on }}
                        accessibilityLabel={dayHeading(d, today)}
                      >
                        <Text style={[styles.dayTop, on && styles.dayTextOn]}>{weekdayShort(d)}</Text>
                        <Text style={[styles.dayNum, on && styles.dayTextOn]}>{parseYMD(d).d}</Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            ) : null}

            <View style={styles.amountBlock}>
              {tap ? <Text style={styles.fieldLabel}>How many taps?</Text> : null}
              <View style={styles.amountRow}>
                {tap ? <StepButton icon="minus" label="One fewer" onPress={() => step(-1)} disabled={(value ?? 0) <= 1} /> : null}
                <TextInput
                  testID="past-amount-input"
                  value={amount}
                  onChangeText={(t) => {
                    setAmount(t);
                    setLocalError(null);
                  }}
                  keyboardType={tap ? 'number-pad' : 'decimal-pad'}
                  autoFocus={!tap}
                  selectTextOnFocus
                  placeholder="0"
                  placeholderTextColor={color.textMuted}
                  selectionColor={color.accent}
                  accessibilityLabel={tap ? 'Number of taps' : `${oneGo ? 'Attempt' : 'Amount'}${counter.unit ? ` in ${counter.unit}` : ''}`}
                  style={[styles.amount, tap && styles.amountTap]}
                  maxLength={12}
                />
                {tap ? <StepButton icon="plus" label="One more" onPress={() => step(1)} disabled={(value ?? 0) >= PAST_TAPS_MAX} /> : null}
              </View>
              {counter.unit ? <Text style={styles.unit}>{counter.unit}</Text> : null}
            </View>

            {shown ? (
              <Text style={styles.error} accessibilityLiveRegion="assertive">
                {shown}
              </Text>
            ) : preview ? (
              <Text style={styles.preview} accessibilityLiveRegion="polite" testID="past-preview">
                {preview}
              </Text>
            ) : null}

            {!tap ? (
              <TextField
                label="Note (optional)"
                value={note}
                onChangeText={(t) => setNote(t.slice(0, NOTE_MAX))}
                placeholder="What was this?"
                maxLength={NOTE_MAX}
                maxLengthCounter={NOTE_MAX}
                returnKeyType="done"
                testID="past-note-input"
              />
            ) : null}
          </ScrollView>
          <PrimaryButton label={label} onPress={submit} disabled={!valid} busy={busy} testID="past-submit" />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function shortDay(d: CalendarDate): string {
  const { d: day } = parseYMD(d);
  return `${weekdayShort(d)} ${day}`;
}

function StepButton({ icon, label, onPress, disabled }: { icon: 'plus' | 'minus'; label: string; onPress: () => void; disabled: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [styles.stepBtn, pressed && styles.stepPressed, disabled && styles.stepOff]}
    >
      <Icon name={icon} size={22} strokeWidth={2.4} />
    </Pressable>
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
  grip: { alignSelf: 'center', width: 38, height: 4, borderRadius: 2, backgroundColor: color.surface, marginBottom: space.xxs },
  headRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: space.sm },
  headText: { flex: 1, gap: 2 },
  sofar: { ...type.secondary, fontSize: 15 },
  body: { gap: space.lg, paddingBottom: space.md },
  daysBlock: { gap: space.xs },
  fieldLabel: { ...type.caption, color: color.textPrimary, fontSize: 15, textAlign: 'left' },
  days: { gap: space.xs, paddingRight: space.md },
  dayChip: { width: 48, paddingVertical: space.xs, borderRadius: 14, backgroundColor: color.field, alignItems: 'center' },
  dayChipOn: { backgroundColor: color.accent },
  dayTop: { color: color.textSecondary, fontSize: 12, fontWeight: '600' },
  dayNum: { color: color.textPrimary, fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'] },
  dayTextOn: { color: color.onAccent },
  amountBlock: { alignItems: 'center', paddingVertical: space.xs, gap: space.xxs },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  amount: { fontSize: 64, fontWeight: '800', fontVariant: ['tabular-nums'], color: color.textPrimary, textAlign: 'center', minWidth: 160, padding: 0 },
  amountTap: { minWidth: 110 },
  unit: { ...type.secondary, fontSize: 17, marginTop: -2 },
  stepBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: color.field, alignItems: 'center', justifyContent: 'center' },
  stepPressed: { backgroundColor: color.surface },
  stepOff: { opacity: 0.35 },
  preview: { ...type.caption, color: color.textPrimary, textAlign: 'center', fontSize: 15, fontWeight: '600' },
  error: { ...type.caption, color: color.destructive, textAlign: 'center', fontSize: 14 },
});
