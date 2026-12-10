import { router, Stack } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../shared/components/Text';

import type { Counter } from '../../domain/counter/types';
import { parseTarget, TITLE_MAX, UNIT_MAX } from '../../domain/counter/validation';
import { PERIOD_LABEL, REPEAT_LABEL } from '../../domain/period/format';
import { validateTaskTitle } from '../../domain/tasks/rules';
import type { TaskProgress } from '../../domain/tasks/types';
import { haptics } from '../../platform/haptics/haptics';
import { useDashboard } from '../../services/queries';
import { useTaskServices } from '../../services/useTaskServices';
import {
  ChoiceList,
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
import { color, FONT, radius, space, type } from '../../shared/theme';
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
 * counts here or follows a Counter's progress for the day.
 */
export function TaskEditorScreen({ existing }: { existing: TaskProgress | null }) {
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
      ? { ok: false, error: 'Set how much to do today.' }
      : parsed;
  const valid = titleCheck.ok && target.ok && (source === 'own' || linked != null);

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
    try {
      if (task) await services.update(task.id, draft, repeatDaily);
      else await services.create(today, draft, repeatDaily);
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
                label={oneGo ? 'How many in one go?' : 'How much today?'}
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
              ? `Done when you complete ${linked.title} today.`
              : oneGo
                ? `Done when one attempt on ${linked.title} today reaches this.`
                : `Fills with what you add to ${linked.title} today. Open it from the list to log.`}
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

        <Group>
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
        </Group>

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

const styles = StyleSheet.create({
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
});
