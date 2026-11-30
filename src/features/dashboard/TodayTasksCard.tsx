import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../shared/components/Text';

import type { TaskDayReadModel } from '../../data/queries/readModels';
import { Icon } from '../../shared/components';
import { color, radius, space, type } from '../../shared/theme';
import { daySummaryLine, PlanBar, taskProgressLabel, TaskRing } from '../tasks/TaskVisuals';

const SHOWN = 4;

/**
 * Today's plan on the Dashboard: how the day is going at a glance, the first
 * few tasks, one tap to the full list. With nothing planned it is a quiet
 * invitation, never a nag.
 */
export function TodayTasksCard({ day, onPress }: { day: TaskDayReadModel; onPress: () => void }) {
  const { tasks, summary } = day;
  if (tasks.length === 0) {
    return (
      <Pressable
        testID="today-tasks-card"
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel="Plan today’s tasks"
        accessibilityHint={
          day.previous ? 'Add tasks or repeat an earlier list' : 'Add a few numbers to reach today'
        }
        style={({ pressed }) => [styles.invite, pressed && styles.pressed]}
      >
        <View style={styles.plus}>
          <Icon name="plus" size={18} tint={color.accent} />
        </View>
        <View style={styles.inviteText}>
          <Text style={styles.title}>Plan today</Text>
          <Text style={styles.meta}>
            {day.previous
              ? 'Add tasks or repeat an earlier list'
              : 'Set a few numbers to reach today'}
          </Text>
        </View>
        <Icon name="chevronRight" size={18} tint={color.textMuted} />
      </Pressable>
    );
  }

  const extra = tasks.length - SHOWN;
  return (
    <Pressable
      testID="today-tasks-card"
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Today’s tasks, ${daySummaryLine(summary)}. ${tasks
        .map((t) => `${t.task.title} ${taskProgressLabel(t)}${t.done ? ', done' : ''}`)
        .join('. ')}`}
      accessibilityHint="Opens today’s tasks"
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.head}>
        <Text style={styles.title}>Today’s tasks</Text>
        <View style={styles.headRight}>
          <Text style={[styles.count, summary.allDone && styles.countDone]}>
            {daySummaryLine(summary)}
          </Text>
          <Icon name="chevronRight" size={16} tint={color.textMuted} />
        </View>
      </View>
      <PlanBar tasks={tasks} />
      <View style={styles.list}>
        {tasks.slice(0, SHOWN).map((t) => (
          <View key={t.task.id} style={styles.item}>
            <TaskRing fraction={t.fraction} done={t.done} size={22} />
            <Text style={[styles.itemTitle, t.done && styles.itemDone]} numberOfLines={1}>
              {t.task.title}
            </Text>
            <Text style={styles.itemValue} numberOfLines={1}>
              {taskProgressLabel(t)}
            </Text>
          </View>
        ))}
        {extra > 0 ? <Text style={styles.more}>{`+${extra} more`}</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: color.card,
    borderRadius: radius.card,
    padding: space.md,
    gap: space.sm,
  },
  pressed: { backgroundColor: '#E6EDE6' },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headRight: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  title: { ...type.counterTitle },
  count: { ...type.caption, fontVariant: ['tabular-nums'] },
  countDone: { color: color.accent, fontWeight: '800' },
  list: { gap: space.xs, marginTop: 2 },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  itemTitle: { fontSize: 15, fontWeight: '600', color: color.textPrimary, flex: 1 },
  itemDone: { color: color.textSecondary },
  itemValue: { ...type.caption, fontWeight: '500', fontVariant: ['tabular-nums'], flexShrink: 0 },
  more: { ...type.caption, fontWeight: '500', marginLeft: 22 + space.xs },
  invite: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 64,
    paddingHorizontal: space.md,
    borderRadius: radius.card,
    backgroundColor: color.card,
  },
  plus: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#E3ECE6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inviteText: { flex: 1, gap: 2 },
  meta: { ...type.caption, fontWeight: '500' },
});
