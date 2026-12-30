import { Pressable, View } from 'react-native';
import { Text } from '../../shared/components/Text';

import type { TaskProgress } from '../../domain/tasks/types';
import { Icon, IconButton } from '../../shared/components';
import { createStyles, FONT, HIT, radius, space, useTheme } from '../../shared/theme';
import { taskA11yLabel, taskProgressLabel, TaskRing } from './TaskVisuals';

/**
 * One planned task. A standalone task carries its own quick add; a linked
 * task opens its Counter, where progress (and any CEREMONY) happens.
 */
export function TaskRow({
  item,
  onPress,
  onQuickAdd,
  onDelete,
  reorder,
}: {
  item: TaskProgress;
  onPress?: () => void;
  /** Standalone tasks on today's list only. */
  onQuickAdd?: () => void;
  reorder?: { onUp?: () => void; onDown?: () => void };
  /** Today's list: the swipe's Delete, offered to VoiceOver as an action too. */
  onDelete?: () => void;
}) {
  const styles = useStyles();
  const { color } = useTheme();
  const { task, counter, done } = item;
  /** Done or not (D-041): a Complete key instead of +1. */
  const check = task.checkoff;
  const where = counter
    ? counter.title === task.title
      ? 'on Counter'
      : `on ${counter.title}`
    : null;
  const base = counter
    ? `${taskProgressLabel(item)} · ${where}${counter.status !== 'active' ? ' (not active)' : ''}`
    : taskProgressLabel(item);
  // Repeats every day (D-046); a run of several days says where it is (D-051).
  const sub = item.span
    ? `${base} · day ${item.span.day} of ${item.span.days}`
    : task.routineId != null
      ? `${base} · every day`
      : base;
  const a11yActions = onDelete
    ? { accessibilityActions: [{ name: 'delete', label: 'Delete' }] }
    : {};
  const onA11yAction = onDelete
    ? (e: { nativeEvent: { actionName: string } }) => {
        if (e.nativeEvent.actionName === 'delete') onDelete();
      }
    : undefined;

  const body = (
    <View style={styles.row}>
      <TaskRing fraction={item.fraction} done={done} />
      <View style={styles.text}>
        <Text style={[styles.title, done && styles.titleDone]} numberOfLines={2}>
          {task.title}
        </Text>
        <Text style={styles.sub} numberOfLines={1}>
          {sub}
        </Text>
      </View>
      {reorder ? (
        <View style={styles.move}>
          <IconButton
            icon="arrowUp"
            onPress={reorder.onUp ?? (() => undefined)}
            disabled={!reorder.onUp}
            accessibilityLabel={`Move ${task.title} up`}
          />
          <IconButton
            icon="arrowDown"
            onPress={reorder.onDown ?? (() => undefined)}
            disabled={!reorder.onDown}
            accessibilityLabel={`Move ${task.title} down`}
          />
        </View>
      ) : onQuickAdd && check ? (
        <Pressable
          testID={`task-complete-${task.id}`}
          onPress={done ? undefined : onQuickAdd}
          disabled={done}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={done ? `${task.title} completed` : `Complete ${task.title}`}
          accessibilityState={{ disabled: done, checked: done }}
          style={({ pressed }) => [
            styles.complete,
            done && styles.completeDone,
            pressed && styles.addPressed,
          ]}
        >
          {done ? <Icon name="check" size={16} tint={color.accent} strokeWidth={3} /> : null}
          <Text style={[styles.completeText, done && styles.addTextDone]}>
            {done ? 'Done' : 'Complete'}
          </Text>
        </Pressable>
      ) : onQuickAdd ? (
        <Pressable
          testID={`task-add-${task.id}`}
          onPress={onQuickAdd}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={`Add one to ${task.title}`}
          accessibilityHint={taskProgressLabel(item)}
          style={({ pressed }) => [
            styles.add,
            done && styles.addDone,
            pressed && styles.addPressed,
          ]}
        >
          <Text style={[styles.addText, done && styles.addTextDone]}>+1</Text>
        </Pressable>
      ) : counter && onPress ? (
        <View style={styles.open}>
          <Text style={styles.openText}>Counter</Text>
          <Icon name="chevronRight" size={16} tint={color.textMuted} />
        </View>
      ) : null}
    </View>
  );

  if (!onPress || reorder) {
    return reorder ? (
      body
    ) : (
      <View
        accessible
        accessibilityLabel={taskA11yLabel(item)}
        {...a11yActions}
        onAccessibilityAction={onA11yAction}
      >
        {body}
      </View>
    );
  }
  return (
    <Pressable
      testID={`task-row-${task.id}`}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={taskA11yLabel(item)}
      accessibilityHint={counter ? `Opens ${counter.title}` : 'Add an amount or see entries'}
      {...a11yActions}
      onAccessibilityAction={onA11yAction}
      style={({ pressed }) => pressed && { backgroundColor: color.pressed }}
    >
      {body}
    </Pressable>
  );
}

const useStyles = createStyles(({ color, type }) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 64,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  text: { flex: 1, gap: 2 },
  title: { ...type.bodyStrong },
  titleDone: { color: color.textSecondary },
  sub: { ...type.caption, fontWeight: '500', fontVariant: ['tabular-nums'] },
  move: { flexDirection: 'row' },
  add: {
    minWidth: 52,
    height: HIT - 4,
    paddingHorizontal: space.sm,
    borderRadius: radius.pill,
    backgroundColor: color.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addDone: { backgroundColor: color.field },
  addPressed: { opacity: 0.8, transform: [{ scale: 0.96 }] },
  addText: {
    color: color.onAccent,
    fontSize: 16,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  addTextDone: { color: color.accent },
  complete: {
    flexDirection: 'row',
    gap: 4,
    minWidth: 96,
    height: HIT - 4,
    paddingHorizontal: space.sm,
    borderRadius: radius.field,
    backgroundColor: color.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  completeDone: { backgroundColor: color.field },
  completeText: {
    fontFamily: FONT.display,
    color: color.onAccent,
    fontSize: 15,
    fontWeight: '800',
  },
  open: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  openText: { ...type.caption, color: color.accent, fontWeight: '700' },
}));
