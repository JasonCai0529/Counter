import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { dayHeading } from '../../domain/period/format';
import type { TaskProgress } from '../../domain/tasks/types';
import { haptics } from '../../platform/haptics/haptics';
import { useTaskDay } from '../../services/queries';
import { useTaskServices } from '../../services/useTaskServices';
import {
  ErrorState,
  Group,
  Icon,
  LoadingState,
  PrimaryButton,
  Screen,
  TextButton,
} from '../../shared/components';
import { Text } from '../../shared/components/Text';
import { userMessageOf } from '../../shared/errors/AppError';
import { formatValue, plural } from '../../shared/formatting/numbers';
import { formatDuration } from '../../shared/formatting/duration';
import { repeatListLabel } from './TaskVisuals';
import { useToday } from '../../shared/hooks/useToday';
import { createStyles, space, useTheme } from '../../shared/theme';

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Repeat an earlier day's list: everything, or only the tasks you pick.
 * Each comes back with fresh progress. Tasks that repeat every day aren't
 * offered — they're already on today's list (D-046). One already on today's
 * list by name starts unticked.
 */
export function RepeatTasksScreen({ from }: { from: string }) {
  const styles = useStyles();
  const today = useToday();
  const source = useTaskDay(from);
  const current = useTaskDay();
  const services = useTaskServices();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const candidates = useMemo(
    () =>
      (source.data?.tasks ?? []).filter((t) => t.task.routineId == null && t.task.endDate == null),
    [source.data?.tasks],
  );
  const already = useMemo(() => {
    const titles = (current.data?.tasks ?? []).map((t) => t.task.title);
    return new Set(
      candidates.filter((c) => titles.some((t) => sameName(t, c.task.title))).map((c) => c.task.id),
    );
  }, [candidates, current.data?.tasks]);

  // Untouched, the picks follow the defaults; a tap makes them the person's own.
  const [picked, setPicked] = useState<Set<string> | null>(null);
  const selected =
    picked ?? new Set(candidates.filter((c) => !already.has(c.task.id)).map((c) => c.task.id));
  const allOn = candidates.length > 0 && selected.size === candidates.length;

  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    haptics.selection();
    setPicked(next);
  };

  const toggleAll = () => {
    haptics.selection();
    setPicked(allOn ? new Set() : new Set(candidates.map((c) => c.task.id)));
  };

  const add = async () => {
    if (selected.size === 0) return;
    setBusy(true);
    setError(null);
    try {
      // Keep the earlier day's order.
      const ids = candidates.filter((c) => selected.has(c.task.id)).map((c) => c.task.id);
      await services.repeat(from, today, ids);
      haptics.selection();
      router.back();
    } catch (e) {
      setError(userMessageOf(e));
      setBusy(false);
    }
  };

  const day = dayHeading(from, today);
  const label = selected.size === 0 ? 'Add' : `Add ${plural(selected.size, 'task')}`;

  let body: React.ReactNode;
  if (source.isPending) body = <LoadingState />;
  else if (source.isError)
    body = <ErrorState body={userMessageOf(source.error)} onRetry={() => source.refetch()} />;
  else if (candidates.length === 0) body = <ErrorState title={`Nothing from ${day} to repeat.`} />;
  else
    body = (
      <>
        <View style={styles.bar}>
          <Text style={styles.caption}>
            {selected.size} of {candidates.length} selected
          </Text>
          <TextButton
            label={allOn ? 'Deselect all' : 'Select all'}
            onPress={toggleAll}
            testID="repeat-toggle-all"
          />
        </View>
        <Group>
          {candidates.map((c) => (
            <PickRow
              key={c.task.id}
              item={c}
              on={selected.has(c.task.id)}
              already={already.has(c.task.id)}
              onPress={() => toggle(c.task.id)}
            />
          ))}
        </Group>
        {error ? (
          <Text style={styles.error} accessibilityLiveRegion="assertive">
            {error}
          </Text>
        ) : null}
        <PrimaryButton
          label={busy ? 'Adding…' : label}
          onPress={add}
          disabled={busy || selected.size === 0}
          testID="repeat-add"
        />
      </>
    );

  return (
    <>
      <Stack.Screen
        options={{
          title: repeatListLabel(from, today),
          headerLeft: () => (
            <TextButton label="Cancel" tone="subtle" onPress={() => router.back()} />
          ),
        }}
      />
      <Screen contentStyle={styles.content}>
        <Text style={styles.lede}>Each task starts fresh today.</Text>
        {body}
      </Screen>
    </>
  );
}

function PickRow({
  item,
  on,
  already,
  onPress,
}: {
  item: TaskProgress;
  on: boolean;
  already: boolean;
  onPress: () => void;
}) {
  const styles = useStyles();
  const { color } = useTheme();
  const { task, counter } = item;
  const what = task.checkoff
    ? 'Just complete it'
    : counter?.measure === 'time'
      ? formatDuration(task.target)
      : `${formatValue(task.target)}${task.unit ? ` ${task.unit}` : ''}`;
  const detail = [
    what,
    counter ? `with ${counter.title}` : null,
    already ? 'already on today’s list' : null,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <Pressable
      testID={`repeat-pick-${task.id}`}
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={`${task.title}, ${detail}`}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: color.pressed }]}
    >
      <View style={[styles.check, on && styles.checkOn]}>
        {on ? <Icon name="check" size={15} tint={color.onAccent} strokeWidth={3} /> : null}
      </View>
      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={2}>
          {task.title}
        </Text>
        <Text style={styles.detail} numberOfLines={1}>
          {detail}
        </Text>
      </View>
    </Pressable>
  );
}

const useStyles = createStyles(({ color, type }) => ({
  content: { gap: space.md },
  lede: { ...type.secondary },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: -space.xs,
  },
  caption: { ...type.caption, fontWeight: '600', fontVariant: ['tabular-nums'] },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 60,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: color.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: color.accent, borderColor: color.accent },
  text: { flex: 1, gap: 2 },
  title: { ...type.bodyStrong },
  detail: { ...type.caption, fontWeight: '500' },
  error: { ...type.caption, color: color.destructive, fontSize: 14 },
}));
