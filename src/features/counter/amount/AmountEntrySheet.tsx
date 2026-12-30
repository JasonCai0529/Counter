import DateTimePicker from '@react-native-community/datetimepicker';
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { Text, TextInput } from '../../../shared/components/Text';

import { earliestLoggableMs, NOTE_MAX, normalizeNote, parseAmount, validateLoggedAt } from '../../../domain/progress/rules';
import type { Counter } from '../../../domain/counter/types';
import { formatDateTime } from '../../../shared/formatting/time';
import { BottomSheet, SheetScrollView, DurationField, type DurationParts, PrimaryButton, TextButton, TextField } from '../../../shared/components';
import { formatDuration, minutesFromParts } from '../../../shared/formatting/duration';
import { formatValue } from '../../../shared/formatting/numbers';
import { createStyles, space, useTheme } from '../../../shared/theme';

export type AmountSubmission = { value: number; note: string | null; loggedAt?: number };

/**
 * Compact Amount entry (docs/03): the number dominates; the note and the
 * retrospective date/time stay secondary behind More Options.
 */
export function AmountEntrySheet({ visible, counter, onCancel, onSubmit }: { visible: boolean; counter: Counter; onCancel: () => void; onSubmit: (s: AmountSubmission) => void }) {
  const styles = useStyles();
  const { color, type } = useTheme();
  const [amount, setAmount] = useState('');
  const [time, setTime] = useState<DurationParts>({ hours: '', minutes: '' });
  const [note, setNote] = useState('');
  const [more, setMore] = useState(false);
  const [when, setWhen] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<TextInput>(null);
  const oneGo = counter.goal === 'single';
  /** A timer's time typed by hand: a session that wasn't timed. */
  const timed = counter.measure === 'time';
  const typedMinutes = timed ? minutesFromParts(time.hours, time.minutes) : null;

  const submit = () => {
    const value = timed
      ? typedMinutes != null
        ? ({ ok: true, value: typedMinutes } as const)
        : ({ ok: false, error: 'Enter how long, in hours and minutes.' } as const)
      : parseAmount(amount);
    if (!value.ok) return setError(value.error);
    const n = normalizeNote(note);
    if (!n.ok) return setError(n.error);
    let loggedAt: number | undefined;
    if (when) {
      const t = validateLoggedAt(when.getTime(), Date.now(), counter.anchorDate);
      if (!t.ok) return setError(t.error);
      loggedAt = t.value;
    }
    onSubmit({ value: value.value, note: n.value, loggedAt });
  };

  return (
    <BottomSheet visible={visible} onDismiss={onCancel}>
      <View style={styles.headRow}>
        <Text style={type.pageTitle} accessibilityRole="header">
          {timed ? (oneGo ? 'Log a session' : 'Add time') : oneGo ? 'Log an attempt' : 'Add progress'}
        </Text>
        <TextButton label="Cancel" onPress={onCancel} tone="subtle" />
      </View>
      <SheetScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body} bounces={false}>
        {timed ? (
          <View style={styles.amountBlock}>
            <DurationField
              value={time}
              onChange={(t) => {
                setTime(t);
                setError(null);
              }}
              autoFocus
              testID="time-input"
            />
          </View>
        ) : (
        <View style={styles.amountBlock}>
          <TextInput
            ref={input}
            testID="amount-input"
            value={amount}
            onChangeText={(t) => {
              setAmount(t);
              setError(null);
            }}
            keyboardType="decimal-pad"
            autoFocus
            placeholder="0"
            placeholderTextColor={color.textMuted}
            selectionColor={color.accent}
            accessibilityLabel={`Amount${counter.unit ? ` in ${counter.unit}` : ''}`}
            style={styles.amount}
            maxLength={12}
          />
          {counter.unit ? <Text style={styles.unit}>{counter.unit}</Text> : null}
        </View>
        )}
        {oneGo ? (
          <Text style={styles.oneGoHint}>
            {timed
              ? `How long was the session, without a break? One sitting of ${formatDuration(counter.target ?? 0)} meets the target.`
              : `How many in one go, without stopping? Reaching ${formatValue(counter.target ?? 0)} in a single attempt meets the target.`}
          </Text>
        ) : null}
        {error ? (
          <Text style={styles.error} accessibilityLiveRegion="assertive">
            {error}
          </Text>
        ) : null}
        <TextField
          label="Note (optional)"
          value={note}
          onChangeText={(t) => setNote(t.slice(0, NOTE_MAX))}
          placeholder="What was this?"
          maxLength={NOTE_MAX}
          maxLengthCounter={NOTE_MAX}
          returnKeyType="done"
          testID="note-input"
        />
        {more ? (
          <View style={styles.more}>
            <Text style={styles.moreLabel}>Date & time</Text>
            <View style={styles.pickerRow}>
              <DateTimePicker
                value={when ?? new Date()}
                mode="datetime"
                display="compact"
                maximumDate={new Date()}
                minimumDate={new Date(earliestLoggableMs(counter.anchorDate))}
                accentColor={color.accent}
                onValueChange={(_, d) => setWhen(d)}
              />
              {when ? <TextButton label="Now" onPress={() => setWhen(null)} tone="subtle" /> : null}
            </View>
            <Text style={styles.moreHint}>{when ? `Logged for ${formatDateTime(when.getTime())}.` : 'Logged for right now.'}</Text>
          </View>
        ) : (
          <TextButton label="More options" onPress={() => setMore(true)} accessibilityLabel="More options: date and time" />
        )}
      </SheetScrollView>
      <PrimaryButton
        label={timed ? (oneGo ? 'Log session' : 'Add time') : oneGo ? 'Log attempt' : 'Add progress'}
        onPress={submit}
        disabled={timed ? typedMinutes == null : amount.trim() === ''}
        testID="amount-submit"
      />
    </BottomSheet>
  );
}

const useStyles = createStyles(({ color, type }) => ({
  oneGoHint: { color: color.textSecondary, fontSize: 14, lineHeight: 19, textAlign: 'center' },
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  body: { gap: space.lg, paddingBottom: space.md },
  amountBlock: { alignItems: 'center', paddingVertical: space.sm },
  amount: { fontSize: 64, fontWeight: '800', fontVariant: ['tabular-nums'], color: color.textPrimary, textAlign: 'center', minWidth: 160, padding: 0 },
  unit: { ...type.secondary, fontSize: 17, marginTop: -2 },
  error: { ...type.caption, color: color.destructive, textAlign: 'center', fontSize: 14 },
  more: { gap: space.xs },
  moreLabel: { ...type.caption, color: color.textPrimary, fontSize: 15 },
  pickerRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  moreHint: { ...type.caption, fontWeight: '500' },
}));
