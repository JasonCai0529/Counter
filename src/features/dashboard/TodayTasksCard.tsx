import { StyleSheet, View } from 'react-native';

import type { TaskDayReadModel } from '../../data/queries/readModels';
import { useTheme } from '../../shared/theme';
import { daySummaryLine, taskProgressLabel } from '../tasks/TaskVisuals';
import { DockCard, DockIcon } from './DockCard';

/**
 * Today's plan on the Dashboard, in one line: a mark per task, how many are
 * done and what's next, one tap to the full list. With nothing planned it is
 * a quiet invitation, never a nag.
 */
export function TodayTasksCard({ day, onPress }: { day: TaskDayReadModel; onPress: () => void }) {
  const { tasks, summary } = day;
  if (tasks.length === 0) {
    return (
      <DockCard
        testID="today-tasks-card"
        leading={<DockIcon name="plus" />}
        title="Plan your day"
        line={
          day.previous ? 'Add tasks or repeat an earlier list' : 'Set targets. Make things happen.'
        }
        onPress={onPress}
        accessibilityLabel="Plan your day"
        accessibilityHint={
          day.previous ? 'Add tasks or repeat an earlier list' : 'Add a few numbers to reach today'
        }
      />
    );
  }

  const next = tasks.find((t) => !t.done);
  return (
    <DockCard
      testID="today-tasks-card"
      leading={<TaskMarks tasks={tasks} />}
      title="Today’s tasks"
      line={
        summary.allDone || !next
          ? daySummaryLine(summary)
          : `${daySummaryLine(summary)}. Next: ${next.task.title}`
      }
      highlight={summary.allDone}
      onPress={onPress}
      accessibilityLabel={`Today’s tasks, ${daySummaryLine(summary)}. ${tasks
        .map((t) => `${t.task.title} ${taskProgressLabel(t)}${t.done ? ', done' : ''}`)
        .join('. ')}`}
      accessibilityHint="Opens today’s tasks"
    />
  );
}

const MARK_H = 26;
const MAX_MARKS = 12;

/**
 * One mark per task, like the marks on the app's dial: a done task stands
 * full height in its place on the progress colours, a started one partly,
 * an untouched one is a short grey stub.
 */
function TaskMarks({
  tasks,
  height = MARK_H,
}: {
  tasks: readonly Pick<TaskDayReadModel['tasks'][number], 'done' | 'fraction'>[];
  height?: number;
}) {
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

const styles = StyleSheet.create({
  marks: { flexDirection: 'row', alignItems: 'flex-end', gap: 5 },
  mark: { width: 6, borderRadius: 3 },
});
