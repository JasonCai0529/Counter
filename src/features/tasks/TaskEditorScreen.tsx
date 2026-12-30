import { router, Stack } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../../shared/components/Text';

import type { Counter } from '../../domain/counter/types';
import { parseTarget, TITLE_MAX, UNIT_MAX } from '../../domain/counter/validation';
import { addDays, type CalendarDate } from '../../domain/period/calendarDate';
import { dayHeading, PERIOD_LABEL, REPEAT_LABEL, runRange } from '../../domain/period/format';
import {
  PLAN_AHEAD_DAYS,
  spanDays,
  TASK_SPAN_MAX_DAYS,
  validateSchedule,
  validateTaskTitle,
} from '../../domain/tasks/rules';
import type { TaskProgress } from '../../domain/tasks/types';
import { haptics } from '../../platform/haptics/haptics';
import { useDashboard } from '../../services/queries';
import { useTaskServices } from '../../services/useTaskServices';
import {
  ChoiceList,
  DayField,
  Group,
  Icon,
  NumericField,
  Screen,
  SecondaryButton,
  Section,
  SwitchRow,
  TextButton,
  TextField,
} from '../../shared/components';
import { userMessageOf } from '../../shared/errors/AppError';
import { useToday } from '../../shared/hooks/useToday';
import { createStyles, FONT, radius, space, useTheme } from '../../shared/theme';
import { askRemoveTask } from './removeTask';

type Source = 'own' | 'counter';
/** A number to reach, or simply done (D-041). */
type Kind = 'number' | 'check';

function counterDetail(c: Counter): string {
  if (c.measure === 'check') return REPEAT_LABEL[c.period];
  const how = c.goal === 'single' ? 'in one go' : c.mode === 'tap' ? 'taps' : 'amounts';
  return [c.unit || null, how, PERIOD_LABEL[c.period].toLowerCase()].filter(Boolean).join(' · ');
}

const KIND_OPTIONS: { value: Kind; label: string }[] = [
  { value: 'number', label: 'Reach a number' },
  { value: 'check', label: 'Just complete it' },
];

/**
 * New and edit share one form. A task always has a number; it either
 * counts here or follows a Counter's progress for the day. It is planned for
 * a day (today or later), or runs over several days with one number for the
 * whole run, or repeats every day (D-051).
 */
export function TaskEditorScreen({
  existing,
  date,
}: {
  existing: TaskProgress | null;
  /** New task: the day it goes on (default today). */
  date?: CalendarDate;
}) {
  const styles = useStyles();
  const { color } = useTheme();
  const services = useTaskServices();
  const today = useToday();
  const dashboard = useDashboard();
  const allCounters = dashboard.data?.counters.map((c) => c.counter) ?? [];
  const task = existing?.task ?? null;
  const [kind, setKind] = useState<Kind>(task?.checkoff ? 'check' : 'number');
  const check = kind === 'check';
  // A done-or-not task follows a done-or-not Counter; a number, a number.
  const counters = allCounters.filter((c) => (c.measure === 'check') === check);

  const [title, setTitle] = useState(task?.title ?? '');
  const [source, setSource] = useState<Source>(task?.counterId ? 'counter' : 'own');
  const [counterId, setCounterId] = useState<string | null>(task?.counterId ?? null);
  const [targetText, setTargetText] = useState(task ? String(task.target) : '');
  const [unit, setUnit] = useState(task && !task.counterId ? task.unit : '');
  const [repeatDaily, setRepeatDaily] = useState(task?.routineId != null);
  const [repeatEnds, setRepeatEnds] = useState(existing?.repeatUntil != null);
  const [start, setStart] = useState<CalendarDate>(task?.localDate ?? date ?? today);
  const [several, setSeveral] = useState(task?.endDate != null);
  const [end, setEnd] = useState<CalendarDate>(task?.endDate ?? addDays(start, 6));
  const [repeatUntil, setRepeatUntil] = useState<CalendarDate>(
    existing?.repeatUntil ?? addDays(start, 13),
  );
  /** Under way: its first day has come, so only its finish can move. */
  const started = !!task && task.localDate <= today;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const autoTitle = useRef<string | null>(null);

  const ownProgress = !!existing && !existing.counter && existing.entries.length > 0;
  const linked = source === 'counter' ? (counters.find((c) => c.id === counterId) ?? null) : null;
  const titleCheck = validateTaskTitle(title);
  const parsed = parseTarget(targetText);
  const target: typeof parsed = check
    ? { ok: true, value: 1 }
    : parsed.ok && parsed.value == null
      ? { ok: false, error: several ? 'Set how much in total.' : 'Set how much to do.' }
      : parsed;
  const when = validateSchedule(
    { start, end: several ? end : null },
    today,
    started && start < today,
  );
  const untilOk = !repeatDaily || !repeatEnds || repeatUntil >= start;
  const valid =
    titleCheck.ok && target.ok && when.ok && untilOk && (source === 'own' || linked != null);
  const runDays = several ? spanDays(start, end) : 1;
  const dayWord = several ? 'over these days' : start === today ? 'today' : 'that day';

  const pickCounter = (id: string) => {
    const c = counters.find((x) => x.id === id);
    setCounterId(id);
    haptics.selection();
    if (!c) return;
    // Name and number follow the Counter until the person types their own.
    if (title.trim() === '' || title === autoTitle.current) {
      setTitle(c.title);
      autoTitle.current = c.title;
    }
    if (!check && targetText.trim() === '' && c.target != null && c.period === 'daily') {
      setTargetText(String(c.target));
    }
  };

  const save = async () => {
    if (!valid || !target.ok) return;
    setBusy(true);
    setError(null);
    const draft = {
      title,
      target: target.value,
      unit: check ? '' : linked ? linked.unit : unit,
      counterId: linked?.id ?? null,
      checkoff: check,
    };
    const options = {
      repeatDaily: !several && repeatDaily,
      repeatUntil: !several && repeatDaily && repeatEnds ? repeatUntil : null,
      endDate: several ? end : null,
    };
    try {
      if (task) await services.update(task.id, draft, { ...options, startDate: start });
      else await services.create(start, draft, options);
      haptics.selection();
      router.back();
    } catch (e) {
      setError(userMessageOf(e));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!task || !existing) return;
    const choice = await askRemoveTask(existing);
    if (!choice) return;
    try {
      await services.remove(task.id, choice === 'stop');
      router.back();
    } catch (e) {
      setError(userMessageOf(e));
    }
  };

  const oneGo = linked?.goal === 'single';
  return (
    <>
      <Stack.Screen
        options={{
          title: task ? 'Edit task' : 'New task',
          headerLeft: () => (
            <TextButton label="Cancel" tone="subtle" onPress={() => router.back()} />
          ),
          headerRight: () => (
            <TextButton
              label={busy ? 'Saving…' : task ? 'Save' : 'Add'}
              onPress={save}
              disabled={!valid || busy}
              testID="task-save"
            />
          ),
        }}
      />
      <Screen contentStyle={styles.content} automaticallyAdjustKeyboardInsets>
        <TextField
          label="Task"
          value={title}
          onChangeText={(t) => {
            setTitle(t.slice(0, TITLE_MAX));
            autoTitle.current = null;
          }}
          placeholder="Push-ups, questions, balls potted…"
          autoFocus={!task}
          maxLength={TITLE_MAX}
          returnKeyType="next"
          testID="task-title"
          error={title.length > 0 && !titleCheck.ok ? titleCheck.error : null}
        />

        {/* Compact, so the number fields stay above the keyboard. */}
        <View style={styles.kinds} accessibilityRole="radiogroup" accessibilityLabel="Kind of task">
          {KIND_OPTIONS.map((o) => {
            const on = o.value === kind;
            const off = ownProgress && !on;
            return (
              <Pressable
                key={o.value}
                testID={`task-kind-${o.value}`}
                disabled={off}
                onPress={() => {
                  if (on) return;
                  haptics.selection();
                  setKind(o.value);
                  // A link to a Counter of the other kind no longer fits.
                  if (
                    counterId &&
                    !allCounters.some(
                      (c) =>
                        c.id === counterId && (c.measure === 'check') === (o.value === 'check'),
                    )
                  ) {
                    setCounterId(null);
                  }
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected: on, disabled: off }}
                style={[styles.kind, on && styles.kindOn, off && styles.kindOff]}
              >
                {o.value === 'check' ? (
                  <Icon
                    name="check"
                    size={16}
                    tint={on ? color.onAccent : color.accent}
                    strokeWidth={2.6}
                  />
                ) : (
                  <Text style={[styles.kindGlyph, on && styles.kindTextOn]}>12</Text>
                )}
                <Text style={[styles.kindText, on && styles.kindTextOn]}>{o.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {check ? null : (
          <View style={styles.amountRow}>
            <View style={styles.amount}>
              <NumericField
                label={oneGo ? 'How many in one go?' : several ? 'How much in total?' : 'How much?'}
                value={targetText}
                onChangeText={setTargetText}
                placeholder="20"
                testID="task-target"
                error={targetText.trim() !== '' && !target.ok ? target.error : null}
              />
            </View>
            {source === 'own' ? (
              <View style={styles.unit}>
                <TextField
                  label="Unit"
                  value={unit}
                  onChangeText={(t) => setUnit(t.slice(0, UNIT_MAX))}
                  placeholder="reps"
                  maxLength={UNIT_MAX}
                  testID="task-unit"
                />
              </View>
            ) : linked?.unit ? (
              <Text style={styles.linkedUnit}>{linked.unit}</Text>
            ) : null}
          </View>
        )}
        {linked ? (
          <Text style={styles.hint}>
            {check
              ? `Done when you complete ${linked.title} ${dayWord}.`
              : oneGo
                ? `Done when one attempt on ${linked.title} ${dayWord} reaches this.`
                : `Fills with what you add to ${linked.title} ${dayWord}. Open it from the list to log.`}
          </Text>
        ) : null}

        <Section title="Count it">
          <ChoiceList<Source>
            accessibilityLabel="Count it"
            value={source}
            onChange={(v) => {
              setSource(v);
              haptics.selection();
            }}
            options={[
              {
                value: 'own',
                title: 'On this list',
                detail: check
                  ? 'Tap Complete here when it’s done.'
                  : 'Log it here with +1 or an amount.',
              },
              {
                value: 'counter',
                title: 'With a Counter',
                detail:
                  counters.length === 0
                    ? check
                      ? 'No Counter you just complete yet.'
                      : 'Create a Counter first.'
                    : ownProgress
                      ? 'This task already has progress of its own.'
                      : 'Use what you record on a Counter today.',
                disabled: counters.length === 0 || ownProgress,
              },
            ]}
          />
        </Section>

        {source === 'counter' && counters.length > 0 ? (
          <Section title="Which Counter?">
            <ChoiceList<string>
              accessibilityLabel="Which Counter"
              value={counterId ?? ''}
              onChange={pickCounter}
              options={counters.map((c) => ({
                value: c.id,
                title: c.title,
                detail: counterDetail(c),
              }))}
            />
          </Section>
        ) : null}

        <Section title="When">
          <Group style={styles.when}>
            {started ? (
              <View style={styles.startedRow} accessible>
                <Text style={styles.dayLabel}>Started</Text>
                <Text style={styles.dayValue}>{dayHeading(start, today)}</Text>
              </View>
            ) : (
              <View style={styles.dayRow}>
                <DayField
                  label={several ? 'Starts' : 'Day'}
                  value={start}
                  min={today}
                  max={addDays(today, PLAN_AHEAD_DAYS)}
                  onChange={(d) => {
                    setStart(d);
                    // Keep the run's length when its first day moves.
                    if (several) setEnd(addDays(d, runDays - 1));
                  }}
                  testID="task-start"
                />
              </View>
            )}
            {repeatDaily && !several ? null : (
              <SwitchRow
                label="Takes several days"
                detail={
                  several
                    ? `${runDays} days, ${runRange(start, end)}. One total across them.`
                    : 'One number to reach across a run of days, like a book in a week.'
                }
                value={several}
                disabled={started && start < today}
                onValueChange={(v) => {
                  setSeveral(v);
                  if (v) {
                    setRepeatDaily(false);
                    if (end <= start) setEnd(addDays(start, 6));
                  }
                  haptics.selection();
                }}
                testID="task-several-days"
              />
            )}
            {several ? (
              <View style={styles.dayRow}>
                <DayField
                  label="Finish by"
                  value={end}
                  min={addDays(start < today ? today : start, start < today ? 0 : 1)}
                  max={addDays(start, TASK_SPAN_MAX_DAYS - 1)}
                  onChange={setEnd}
                  testID="task-end"
                />
              </View>
            ) : null}
          </Group>
        </Section>
        {!when.ok ? (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {when.error}
          </Text>
        ) : null}

        {several ? null : (
          <Group style={styles.when}>
            <SwitchRow
              label="Repeat every day"
              detail={
                repeatDaily
                  ? 'On your list each day, starting fresh. Changes apply from today on.'
                  : 'Put it on your list each day, starting fresh.'
              }
              value={repeatDaily}
              onValueChange={(v) => {
                setRepeatDaily(v);
                haptics.selection();
              }}
              testID="task-repeat-daily"
            />
            {repeatDaily ? (
              <SwitchRow
                label="Stop on a day"
                detail={
                  repeatEnds
                    ? `Last on ${dayHeading(repeatUntil, today)}.`
                    : 'Keeps going until you stop it.'
                }
                value={repeatEnds}
                onValueChange={(v) => {
                  setRepeatEnds(v);
                  if (v && repeatUntil < start) setRepeatUntil(addDays(start, 13));
                  haptics.selection();
                }}
                testID="task-repeat-ends"
              />
            ) : null}
            {repeatDaily && repeatEnds ? (
              <View style={styles.dayRow}>
                <DayField
                  label="Last day"
                  value={repeatUntil}
                  min={start}
                  max={addDays(start, PLAN_AHEAD_DAYS)}
                  onChange={setRepeatUntil}
                  testID="task-repeat-until"
                />
              </View>
            ) : null}
          </Group>
        )}

        {error ? (
          <Text style={styles.error} accessibilityLiveRegion="assertive">
            {error}
          </Text>
        ) : null}

        {task ? (
          <SecondaryButton
            label="Remove task"
            tone="destructive"
            onPress={remove}
            testID="task-remove"
            style={styles.remove}
          />
        ) : null}
      </Screen>
    </>
  );
}

const useStyles = createStyles(({ color, type }) => ({
  kinds: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    borderRadius: radius.control,
    backgroundColor: color.field,
  },
  kind: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    minHeight: 40,
    borderRadius: radius.field,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kindOn: { backgroundColor: color.accent },
  kindOff: { opacity: 0.4 },
  kindGlyph: { fontFamily: FONT.display, fontSize: 14, fontWeight: '800', color: color.accent },
  kindText: { fontSize: 15, fontWeight: '700', color: color.textPrimary },
  kindTextOn: { color: color.onAccent },
  content: { gap: space.lg },
  amountRow: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  amount: { flex: 1 },
  unit: { flex: 1 },
  linkedUnit: { ...type.bodyStrong, color: color.textSecondary, marginTop: 44 },
  hint: { ...type.secondary, marginTop: -space.md },
  error: { ...type.caption, color: color.destructive, fontSize: 14 },
  remove: { marginTop: space.lg },
  when: { backgroundColor: color.white },
  dayRow: { paddingHorizontal: space.md, minHeight: 52, justifyContent: 'center' },
  startedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.md,
    minHeight: 52,
  },
  dayLabel: { ...type.caption, color: color.textPrimary, fontSize: 15 },
  dayValue: { ...type.bodyStrong, fontSize: 15, color: color.textSecondary },
}));
