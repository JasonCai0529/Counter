import { router, Stack } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../shared/components/Text';
import type { SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { dayHeading } from '../../domain/period/format';
import { isTaskDone, summarizeDay, taskFraction } from '../../domain/tasks/rules';
import type { TaskProgress } from '../../domain/tasks/types';
import { haptics } from '../../platform/haptics/haptics';
import { useTaskDay, useTaskHistory } from '../../services/queries';
import { useTaskServices } from '../../services/useTaskServices';
import {
  EmptyState,
  ErrorState,
  Group,
  Icon,
  IconButton,
  LoadingState,
  PrimaryButton,
  Row,
  Screen,
  SecondaryButton,
  Section,
  TextButton,
} from '../../shared/components';
import { userMessageOf } from '../../shared/errors/AppError';
import { formatDelta, formatPercent, plural } from '../../shared/formatting/numbers';
import { formatLongDate } from '../../shared/formatting/time';
import { useNow } from '../../shared/hooks/useNow';
import { color, radius, space, type } from '../../shared/theme';
import { Toast, type ToastHandle, UndoBar, type UndoBarHandle } from '../counter/UndoBar';
import { askRemoveTask } from './removeTask';
import { SwipeToDelete } from './SwipeToDelete';
import { TaskLogSheet } from './TaskLogSheet';
import { TaskRow } from './TaskRow';
import { addFromListLabel, daySummaryLine, PlanBar, repeatListLabel } from './TaskVisuals';

/** Applies not-yet-confirmed adds so the list answers a tap at once. */
function withPending(tasks: TaskProgress[], pending: Record<string, number>): TaskProgress[] {
  return tasks.map((t) => {
    const extra = pending[t.task.id] ?? 0;
    if (extra === 0) return t;
    const progress = t.progress + extra;
    return {
      ...t,
      progress,
      done: isTaskDone(progress, t.task.target),
      fraction: taskFraction(progress, t.task.target),
    };
  });
}

export function TaskListScreen() {
  const query = useTaskDay();
  const history = useTaskHistory();
  const services = useTaskServices();
  const now = useNow();
  const [pending, setPending] = useState<Record<string, number>>({});
  const [sheetId, setSheetId] = useState<string | null>(null);
  const [reordering, setReordering] = useState(false);
  const [order, setOrder] = useState<string[]>([]);
  const [celebrate, setCelebrate] = useState(false);
  const undo = useRef<UndoBarHandle>(null);
  const toast = useRef<ToastHandle>(null);
  const lastAdd = useRef<string | null>(null);
  const swipes = useRef(new Map<string, SwipeableMethods>());

  const data = query.data;
  const tasks = useMemo(() => withPending(data?.tasks ?? [], pending), [data?.tasks, pending]);
  const summary = useMemo(() => summarizeDay(tasks), [tasks]);

  // The list acknowledges the moment it is finished — once, while you're here
  // (including on return from a Counter that finished the last task).
  const [prevAllDone, setPrevAllDone] = useState<boolean | null>(null);
  if (data && prevAllDone !== summary.allDone) {
    setPrevAllDone(summary.allDone);
    setCelebrate(prevAllDone === false && summary.allDone);
  }
  useEffect(() => {
    if (celebrate) haptics.targetReached();
  }, [celebrate]);

  const add = useCallback(
    (item: TaskProgress, value: number) => {
      // A check task is done once; its button is already "Done" (D-041).
      if (item.task.checkoff && item.done) return;
      haptics.progressPress();
      const id = item.task.id;
      setPending((p) => ({ ...p, [id]: (p[id] ?? 0) + value }));
      services
        .record(id, value)
        .then((r) => {
          lastAdd.current = r.entryId;
          undo.current?.show(
            item.task.checkoff
              ? `Done · ${item.task.title}`
              : `${formatDelta(value, item.task.unit)} · ${item.task.title}`,
          );
        })
        .catch((e) => toast.current?.show(userMessageOf(e, 'progress_write_failed'), 'error'))
        .finally(() =>
          setPending((p) => {
            const next = { ...p, [id]: (p[id] ?? 0) - value };
            if (Math.abs(next[id]!) < 1e-9) delete next[id];
            return next;
          }),
        );
    },
    [services],
  );

  const onUndo = useCallback(() => {
    const id = lastAdd.current;
    lastAdd.current = null;
    if (id) services.deleteEntry(id).catch((e) => toast.current?.show(userMessageOf(e), 'error'));
  }, [services]);

  const deleteEntry = useCallback(
    (entryId: string) => {
      if (lastAdd.current === entryId) {
        lastAdd.current = null;
        undo.current?.hide();
      }
      services.deleteEntry(entryId).catch((e) => toast.current?.show(userMessageOf(e), 'error'));
    },
    [services],
  );

  // All of an earlier list, or only the tasks you pick.
  const repeat = () => {
    if (!data?.previous) return;
    router.push({ pathname: '/tasks/repeat', params: { from: data.previous.date } });
  };

  // One row open at a time, as in Mail.
  const onSwipeOpen = (id: string) => {
    for (const [other, s] of swipes.current) if (other !== id) s.close();
  };

  const remove = async (item: TaskProgress) => {
    const choice = await askRemoveTask(item);
    if (!choice) return;
    try {
      await services.remove(item.task.id, choice === 'stop');
      haptics.selection();
    } catch (e) {
      toast.current?.show(userMessageOf(e), 'error');
    }
  };

  const toggleReorder = async () => {
    if (reordering) {
      try {
        await services.reorder(data!.date, order);
      } catch (e) {
        toast.current?.show(userMessageOf(e), 'error');
      }
    } else {
      setOrder(tasks.map((t) => t.task.id));
    }
    haptics.selection();
    setReordering(!reordering);
  };

  const move = (index: number, delta: number) => {
    const next = [...order];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target]!, next[index]!];
    haptics.selection();
    setOrder(next);
  };

  const showEdit = tasks.length > 1;
  const headerRight = () => (
    <View style={[styles.headerActions, showEdit && !reordering && styles.headerActionsPair]}>
      {showEdit ? (
        <TextButton
          label={reordering ? 'Done' : 'Edit'}
          onPress={toggleReorder}
          testID="tasks-reorder"
          accessibilityLabel={reordering ? 'Done reordering' : 'Change the order'}
        />
      ) : null}
      {!reordering ? (
        <IconButton
          icon="plus"
          onPress={() => router.push('/tasks/edit')}
          accessibilityLabel="Add a task"
          testID="task-new"
        />
      ) : null}
    </View>
  );

  const sheetItem = sheetId ? (tasks.find((t) => t.task.id === sheetId) ?? null) : null;

  let body: React.ReactNode;
  if (query.isPending) body = <LoadingState label="Loading today’s tasks" />;
  else if (query.isError || !data)
    body = <ErrorState body={userMessageOf(query.error)} onRetry={() => query.refetch()} />;
  else if (tasks.length === 0)
    body = (
      <EmptyState
        title="What will you get done today?"
        body="Plan a few things with a number to reach — 20 push-ups, 30 questions, 50 balls potted. Each one fills as you go."
        action={
          <View style={styles.emptyActions}>
            <PrimaryButton
              label="Add a task"
              onPress={() => router.push('/tasks/edit')}
              testID="task-first"
            />
            {data.previous ? (
              <SecondaryButton
                label={repeatListLabel(data.previous.date, data.date)}
                accessibilityHint={plural(data.previous.count, 'task')}
                onPress={repeat}
                testID="task-repeat"
              />
            ) : null}
          </View>
        }
      />
    );
  else {
    const byId = new Map(tasks.map((t) => [t.task.id, t]));
    const shown = reordering
      ? order.map((id) => byId.get(id)).filter((t): t is TaskProgress => !!t)
      : tasks;
    body = (
      <>
        <View
          style={styles.summary}
          accessible
          accessibilityRole="summary"
          accessibilityLabel={`${daySummaryLine(summary)}. ${
            summary.allDone
              ? 'Everything on today’s list is done.'
              : `${formatPercent(summary.fraction)} of today’s plan.`
          }`}
        >
          <Text style={styles.summaryTitle} testID="tasks-summary">
            {daySummaryLine(summary)}
          </Text>
          <PlanBar tasks={tasks} height={10} />
          {summary.allDone ? (
            <Animated.View
              entering={celebrate ? ZoomIn.springify().damping(14) : undefined}
              style={styles.doneBanner}
            >
              <Icon name="check" size={18} tint={color.onAccent} strokeWidth={3} />
              <Text style={styles.doneText}>Everything on today’s list is done.</Text>
            </Animated.View>
          ) : (
            <Text style={styles.summaryCaption}>
              {formatPercent(summary.fraction)} of today’s plan
            </Text>
          )}
        </View>

        <Group>
          {shown.map((t, i) =>
            reordering ? (
              <TaskRow
                key={t.task.id}
                item={t}
                reorder={{
                  onUp: i > 0 ? () => move(i, -1) : undefined,
                  onDown: i < shown.length - 1 ? () => move(i, 1) : undefined,
                }}
              />
            ) : (
              <SwipeToDelete
                key={t.task.id}
                ref={(s) => {
                  if (s) swipes.current.set(t.task.id, s);
                  else swipes.current.delete(t.task.id);
                }}
                onOpen={() => onSwipeOpen(t.task.id)}
                onDelete={() => remove(t)}
                testID={`task-delete-${t.task.id}`}
              >
                <TaskRow
                  item={t}
                  onPress={() =>
                    t.counter ? router.push(`/counter/${t.counter.id}`) : setSheetId(t.task.id)
                  }
                  onQuickAdd={t.counter ? undefined : () => add(t, 1)}
                  onDelete={() => remove(t)}
                />
              </SwipeToDelete>
            ),
          )}
        </Group>
        {!reordering ? (
          <Group>
            <Row
              label="Add a task"
              tone="accent"
              onPress={() => router.push('/tasks/edit')}
              testID="task-add-row"
            />
            {data.previous ? (
              <Row
                label={addFromListLabel(data.previous.date, data.date)}
                tone="accent"
                accessibilityHint="Choose which tasks to repeat"
                onPress={repeat}
                testID="task-repeat-row"
              />
            ) : null}
          </Group>
        ) : null}
      </>
    );
  }

  const past = history.data ?? [];
  return (
    <View style={styles.fill}>
      <Stack.Screen options={{ headerRight }} />
      <Screen contentStyle={styles.content}>
        <Text style={styles.date}>{formatLongDate(now)}</Text>
        {body}
        {!reordering && past.length > 0 ? (
          <Section title="Earlier days" style={styles.past}>
            <Group>
              {past.map((d) => (
                <Row
                  key={d.date}
                  label={dayHeading(d.date, data?.date ?? d.date)}
                  value={daySummaryLine(d.summary)}
                  detail={d.titles.join(', ')}
                  chevron
                  onPress={() => router.push(`/tasks/day/${d.date}`)}
                  testID={`task-day-${d.date}`}
                />
              ))}
            </Group>
          </Section>
        ) : null}
      </Screen>
      <UndoBar ref={undo} onUndo={onUndo} topOffset={space.xs} />
      <Toast ref={toast} topInset={0} />
      <TaskLogSheet
        key={sheetId ?? 'closed'}
        item={sheetItem}
        onClose={() => setSheetId(null)}
        onAdd={(v) => sheetItem && add(sheetItem, v)}
        onDeleteEntry={deleteEntry}
        onEdit={() => {
          const id = sheetId;
          setSheetId(null);
          if (id) router.push({ pathname: '/tasks/edit', params: { taskId: id } });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.background },
  content: { gap: space.lg },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: space.xxs },
  // The plus glyph sits ~14 pt inside its 44 pt tap box; "Edit" only 4 pt inside its own.
  // Matching that on the left keeps the pair centred in the header's glass pill.
  headerActionsPair: { paddingLeft: 10 },
  date: { ...type.secondary, marginTop: -space.xs },
  summary: {
    gap: space.sm,
    padding: space.lg,
    borderRadius: radius.card,
    backgroundColor: color.card,
  },
  summaryTitle: { ...type.question, fontVariant: ['tabular-nums'] },
  summaryCaption: { ...type.secondary, fontVariant: ['tabular-nums'] },
  doneBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    alignSelf: 'flex-start',
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    borderRadius: radius.pill,
    backgroundColor: color.accent,
  },
  doneText: { color: color.onAccent, fontSize: 15, fontWeight: '700' },
  emptyActions: { alignSelf: 'stretch', gap: space.sm, marginTop: space.md },
  past: { marginTop: space.md },
});
