import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Text } from '../../shared/components/Text';

import type { CounterReadModel } from '../../data/queries/readModels';
import type { CounterPeriod } from '../../domain/counter/types';
import { parseTarget, TITLE_MAX, UNIT_MAX, validateTitle } from '../../domain/counter/validation';
import { PERIOD_LABEL, REPEAT_DESCRIPTION } from '../../domain/period/format';
import { formatReminderTime } from '../../domain/reminder/types';
import { haptics } from '../../platform/haptics/haptics';
import { isRewardFilePresent } from '../../platform/media/rewardFiles';
import { useCounterServices } from '../../services/useCounterServices';
import {
  ChoiceList,
  confirm,
  DurationField,
  type DurationParts,
  Group,
  NumericField,
  TextButton,
  Row,
  Screen,
  Section,
  SwitchRow,
  TextField,
} from '../../shared/components';
import { partsFromMinutes } from '../../shared/formatting/duration';
import { amountText } from '../../shared/formatting/measure';
import { userMessageOf } from '../../shared/errors/AppError';
import { plural } from '../../shared/formatting/numbers';
import { createStyles, space } from '../../shared/theme';
import { COUNT_STYLE_OPTIONS } from '../create-counter/CountStyleBadge';
import {
  COUNT_STYLE_LABEL,
  type CountStyle,
  countStyleOf,
  fromCountStyle,
  PERIOD_OPTIONS,
  REPEAT_OPTIONS,
  timeTarget,
} from '../create-counter/countStyles';

export function CounterSettingsScreen({ detail }: { detail: CounterReadModel }) {
  const styles = useStyles();
  const { counter, entryCount, reward, reminder } = detail;
  const services = useCounterServices();
  const [title, setTitle] = useState(counter.title);
  const [style, setStyle] = useState<CountStyle>(countStyleOf(counter));
  // The prototype rendered a null target as the text "null"; empty means none.
  const [targetText, setTargetText] = useState(
    counter.target != null ? String(counter.target) : '',
  );
  const [targetTime, setTargetTime] = useState<DurationParts>(
    counter.measure === 'time' && counter.target != null
      ? partsFromMinutes(counter.target)
      : { hours: '', minutes: '' },
  );
  const [oneSitting, setOneSitting] = useState(
    counter.measure === 'time' && counter.goal === 'single',
  );
  const [unit, setUnit] = useState(counter.unit);
  const [period, setPeriod] = useState<CounterPeriod>(counter.period);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasHistory = entryCount > 0;
  const titleCheck = validateTitle(title);
  const oneGo = style === 'single';
  const timer = style === 'timer';
  /** Done or not (D-041): no target or unit to edit. */
  const complete = style === 'complete';
  const parsed = parseTarget(targetText);
  const target: typeof parsed = complete
    ? { ok: true, value: 1 }
    : timer
      ? timeTarget(targetTime, oneSitting)
      : oneGo && parsed.ok && parsed.value == null
        ? { ok: false, error: 'In one go needs a target to reach.' }
        : parsed;
  const shape = fromCountStyle(style, timer && oneSitting);
  const dirty =
    title.trim() !== counter.title ||
    style !== countStyleOf(counter) ||
    shape.goal !== counter.goal ||
    (target.ok ? target.value : NaN) !== counter.target ||
    (!timer && !complete && unit.trim() !== counter.unit) ||
    period !== counter.period;
  const valid = titleCheck.ok && target.ok;

  const save = async () => {
    if (!valid || !target.ok) return;
    if (hasHistory && period !== counter.period) {
      const ok = await confirm({
        title: `Measure ${PERIOD_LABEL[period].toLowerCase()}?`,
        message: `Your ${plural(entryCount, 'entry', 'entries')} stay exactly as recorded. History and statistics will be regrouped by ${PERIOD_LABEL[period].toLowerCase()} periods, so past totals and target results may look different.`,
        confirmLabel: 'Change period',
      });
      if (!ok) return;
    }
    if (hasHistory && !timer && !complete && unit.trim() !== counter.unit) {
      const ok = await confirm({
        title: 'Change the unit?',
        message:
          'Existing numbers are not converted. An entry recorded as 60 stays 60 under the new unit.',
        confirmLabel: 'Change unit',
      });
      if (!ok) return;
    }
    setBusy(true);
    setError(null);
    try {
      await services.updateCounter(counter.id, {
        title,
        ...shape,
        target: target.value,
        unit: complete ? '' : unit,
        period,
      });
      haptics.selection();
      router.back();
    } catch (e) {
      setError(userMessageOf(e));
    } finally {
      setBusy(false);
    }
  };

  const lifecycle = async (status: 'completed' | 'archived' | 'active') => {
    try {
      if (status === 'completed') {
        const ok = await confirm({
          title: 'Mark as complete?',
          message:
            'It moves to Past Counters with all of its history. Reminders stop. You can reopen it anytime.',
          confirmLabel: 'Mark complete',
        });
        if (!ok) return;
      } else if (status === 'archived') {
        const ok = await confirm({
          title: 'Archive this Counter?',
          message:
            'It moves to Past Counters with all of its history. Reminders stop. You can restore it anytime.',
          confirmLabel: 'Archive Counter',
        });
        if (!ok) return;
      }
      await services.setStatus(counter.id, status);
      haptics.selection();
      if (status === 'active') router.back();
      else router.dismissTo('/');
    } catch (e) {
      setError(userMessageOf(e));
    }
  };

  const remove = async () => {
    haptics.destructiveConfirmation();
    const ok = await confirm({
      title: `Delete “${counter.title}”?`,
      message: hasHistory
        ? `This permanently deletes the Counter and all ${plural(entryCount, 'entry', 'entries')}, its reward and reminder. This can’t be undone. To keep the history, archive it instead.`
        : 'This permanently deletes the Counter. This can’t be undone.',
      confirmLabel: 'Delete permanently',
      destructive: true,
    });
    if (!ok) return;
    try {
      await services.deleteCounter(counter.id);
      router.dismissTo('/');
    } catch (e) {
      setError(userMessageOf(e));
    }
  };

  const rewardValue = reward
    ? isRewardFilePresent(reward)
      ? reward.kind === 'video'
        ? 'Video'
        : 'Sound'
      : 'File missing'
    : 'None';
  const reminderValue = reminder?.enabled ? formatReminderTime(reminder.timeMinutes) : 'Off';

  return (
    <Screen>
      <Stack.Screen
        options={{
          headerRight: () => (
            <TextButton
              label={busy ? 'Saving…' : 'Save'}
              onPress={save}
              disabled={!dirty || !valid || busy}
              testID="settings-save"
            />
          ),
        }}
      />
      <Section title="Details">
        <TextField
          label="Name"
          value={title}
          onChangeText={setTitle}
          maxLength={TITLE_MAX}
          error={titleCheck.ok ? null : titleCheck.error}
          testID="settings-title"
        />
        {complete ? null : timer ? (
          <View style={styles.timeTarget}>
            <Text style={styles.fieldLabel}>Target</Text>
            <DurationField
              value={targetTime}
              onChange={setTargetTime}
              size="field"
              label="Target"
              testID="settings-target-time"
            />
            <Text style={[styles.fieldHint, !target.ok && styles.fieldError]}>
              {!target.ok
                ? target.error
                : oneSitting
                  ? 'Reached only when a single session lasts this long.'
                  : 'Leave empty for no target.'}
            </Text>
          </View>
        ) : (
          <>
            <NumericField
              label="Target"
              value={targetText}
              onChangeText={setTargetText}
              placeholder={oneGo ? 'Required' : 'No target'}
              hint={
                oneGo
                  ? 'Reached only when a single attempt gets there.'
                  : counter.target != null && targetText.trim() === ''
                    ? 'Without a target there is no percentage and no celebration.'
                    : 'Leave empty for no target.'
              }
              error={target.ok ? null : target.error}
              testID="settings-target"
            />
            <TextField
              label="Unit"
              value={unit}
              onChangeText={setUnit}
              placeholder="Optional"
              maxLength={UNIT_MAX}
            />
          </>
        )}
      </Section>

      <Section
        title="Counting"
        footer={
          hasHistory
            ? `Locked because ${plural(entryCount, 'entry has', 'entries have')} been recorded. Changing it would change what your history means.`
            : undefined
        }
      >
        {hasHistory ? (
          <Group>
            <Row
              label="Mode"
              value={COUNT_STYLE_LABEL[countStyleOf(counter)]}
              accessibilityHint="Locked"
            />
          </Group>
        ) : (
          <ChoiceList
            options={COUNT_STYLE_OPTIONS}
            value={style}
            onChange={setStyle}
            accessibilityLabel="Counting mode"
          />
        )}
        {timer ? (
          <Group>
            <SwitchRow
              label="In one sitting"
              detail="Only a single uninterrupted session reaches the target."
              value={oneSitting}
              onValueChange={setOneSitting}
              disabled={hasHistory}
              testID="settings-one-sitting"
            />
          </Group>
        ) : null}
      </Section>

      <Section
        title={complete ? 'How often' : 'Period'}
        footer={
          hasHistory
            ? 'Changing the period regroups history and statistics. Recorded entries never change.'
            : undefined
        }
      >
        <ChoiceList
          options={complete ? REPEAT_OPTIONS : PERIOD_OPTIONS}
          value={period}
          onChange={setPeriod}
          accessibilityLabel={complete ? 'How often' : 'Period'}
        />
      </Section>

      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="assertive">
          {error}
        </Text>
      ) : null}

      <Section title="Reward and reminder">
        <Group>
          <Row
            label="Reward clip"
            detail={
              counter.target == null && reward
                ? 'Plays only when a target is reached. Set a target to use it.'
                : 'Plays when you reach your target.'
            }
            value={rewardValue}
            chevron
            onPress={() => router.push(`/counter/${counter.id}/reward`)}
          />
          <Row
            label="Reminder"
            value={reminderValue}
            chevron
            onPress={() => router.push(`/counter/${counter.id}/reminder`)}
          />
        </Group>
      </Section>

      <Section
        title="Lifecycle"
        footer={
          counter.measure === 'check'
            ? REPEAT_DESCRIPTION[counter.period]
            : counter.target != null
              ? `Target: ${amountText(counter, counter.target)}${counter.goal === 'single' ? (counter.measure === 'time' ? ' in one sitting' : ' in one go') : ''} ${TARGET_SPAN[counter.period]}.`
              : undefined
        }
      >
        <Group>
          {counter.status === 'active' ? (
            <>
              <Row
                label="Mark as complete"
                tone="accent"
                onPress={() => lifecycle('completed')}
                detail="For a pursuit you’ve finished."
              />
              <Row
                label="Archive"
                tone="accent"
                onPress={() => lifecycle('archived')}
                detail="Keep it without calling it finished."
              />
            </>
          ) : (
            <Row
              label={counter.status === 'completed' ? 'Reopen' : 'Restore'}
              tone="accent"
              onPress={() => lifecycle('active')}
              detail="Back to the Dashboard, history intact."
            />
          )}
        </Group>
      </Section>

      <View style={styles.danger}>
        <Group>
          <Row label="Delete Counter" tone="destructive" onPress={remove} testID="delete-counter" />
        </Group>
        <Text style={styles.dangerNote}>
          Deleting is permanent and removes all history for this Counter.
        </Text>
      </View>
    </Screen>
  );
}

/** How a target reads against its period: "3 sessions a day". */
const TARGET_SPAN: Record<CounterPeriod, string> = {
  daily: 'a day',
  weekly: 'a week',
  monthly: 'a month',
  lifetime: 'in total',
};

const useStyles = createStyles(({ color, type }) => ({
  error: { ...type.caption, color: color.destructive, fontSize: 14 },
  timeTarget: { gap: space.xs },
  fieldLabel: { ...type.caption, color: color.textPrimary, fontSize: 15 },
  fieldHint: { ...type.caption, fontWeight: '500' },
  fieldError: { color: color.destructive },
  danger: { gap: space.xs, marginTop: space.lg },
  dangerNote: { ...type.caption, fontWeight: '500', paddingHorizontal: space.xxs },
}));
