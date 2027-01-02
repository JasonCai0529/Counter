import { Pressable, View } from 'react-native';
import { Text } from '../../shared/components/Text';

import type { TaskDayReadModel } from '../../data/queries/readModels';
import { Icon, ScalePressable } from '../../shared/components';
import { createStyles, radius, space, useTheme } from '../../shared/theme';
import { daySummaryLine, taskProgressLabel } from '../tasks/TaskVisuals';

/**
 * Today's plan on the Dashboard, in one line: a mark per task, how many are
 * done and what's next, one tap to the full list. With nothing planned it is
 * a quiet invitation, never a nag.
 */
export function TodayTasksCard({ day, onPress }: { day: TaskDayReadModel; onPress: () => void }) {
  const styles = useStyles();
  const { color } = useTheme();
  const { tasks, summary } = day;
  if (tasks.length === 0) {
    return (
      <Pressable
        testID="today-tasks-card"
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel="Plan your day"
        accessibilityHint={
          day.previous ? 'Add tasks or repeat an earlier list' : 'Add a few numbers to reach today'
        }
        style={({ pressed }) => [styles.invite, pressed && styles.pressed]}
      >
        <View style={styles.plus}>
          <Icon name="plus" size={18} tint={color.accent} />
        </View>
        <View style={styles.inviteText}>
          <Text style={styles.title}>Plan your day</Text>
          <Text style={styles.meta}>
            {day.previous
              ? 'Add tasks or repeat an earlier list'
              : 'Set targets. Make things happen.'}
          </Text>
        </View>
        <Icon name="chevronRight" size={18} tint={color.textMuted} />
      </Pressable>
    );
  }

  const next = tasks.find((t) => !t.done);
  return (
    <ScalePressable
      testID="today-tasks-card"
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Today’s tasks, ${daySummaryLine(summary)}. ${tasks
        .map((t) => `${t.task.title} ${taskProgressLabel(t)}${t.done ? ', done' : ''}`)
        .join('. ')}`}
      accessibilityHint="Opens today’s tasks"
      style={styles.row}
    >
      <TaskMarks tasks={tasks} />
      <View style={styles.rowText}>
        <Text style={styles.title}>Today’s tasks</Text>
        <Text style={[styles.meta, summary.allDone && styles.metaDone]} numberOfLines={1}>
          {summary.allDone || !next
            ? daySummaryLine(summary)
            : `${daySummaryLine(summary)}. Next: ${next.task.title}`}
        </Text>
      </View>
      <Icon name="chevronRight" size={18} tint={color.textMuted} />
    </ScalePressable>
  );
}

const MARK_H = 26;
const MAX_MARKS = 12;

/**
 * One mark per task, like the marks on the app's dial: a done task stands
 * full height in its place on the progress colours, a started one partly,
 * an untouched one is a short grey stub.
 */
export function TaskMarks({
  tasks,
  height = MARK_H,
}: {
  tasks: readonly Pick<TaskDayReadModel['tasks'][number], 'done' | 'fraction'>[];
  height?: number;
}) {
  const styles = useStyles();
  const { progress: ramps } = useTheme();
  const shown = tasks.slice(0, MAX_MARKS);
  const n = shown.length;
  return (
    <View
      style={[styles.marks, { height }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {shown.map((t, i) => {
        const tone = ramps.at(n === 1 ? 1 : (i + 1) / n);
        const p = Math.max(0, Math.min(1, t.fraction));
        return (
          <View
            key={i}
            style={[
              styles.mark,
              {
                height: t.done ? height : Math.round(height * (0.38 + 0.42 * p)),
                backgroundColor: t.done || p > 0 ? tone : ramps.track,
                opacity: t.done || p === 0 ? 1 : 0.5,
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const useStyles = createStyles(({ color, type }) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 64,
    paddingHorizontal: space.md,
    borderRadius: radius.card,
    backgroundColor: color.white,
  },
  rowText: { flex: 1, minWidth: 0, gap: 1 },
  marks: { flexDirection: 'row', alignItems: 'flex-end', gap: 5 },
  mark: { width: 6, borderRadius: 3 },
  title: { ...type.counterTitle },
  meta: { ...type.caption },
  metaDone: { color: color.accent, fontWeight: '800' },
  invite: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 64,
    paddingHorizontal: space.md,
    borderRadius: radius.card,
    backgroundColor: color.white,
  },
  pressed: { opacity: 0.7 },
  plus: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: color.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inviteText: { flex: 1, gap: 2 },
}));
