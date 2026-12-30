import { router, Stack } from 'expo-router';
import { View } from 'react-native';
import { Text } from '../../shared/components/Text';

import { addDays } from '../../domain/period/calendarDate';
import { calendarLeaf, dayHeading } from '../../domain/period/format';
import { useTaskDay } from '../../services/queries';
import {
  CalendarLeaf,
  ErrorState,
  Group,
  LoadingState,
  Row,
  Screen,
} from '../../shared/components';
import { userMessageOf } from '../../shared/errors/AppError';
import { formatPercent } from '../../shared/formatting/numbers';
import { useToday } from '../../shared/hooks/useToday';
import { createStyles, radius, space } from '../../shared/theme';
import { TaskRow } from './TaskRow';
import { daySummaryLine, PlanBar } from './TaskVisuals';

/**
 * Another day's list. An earlier day is shown as it ended: read-only, a
 * record, not a to-do. A day ahead is a plan you can still shape (D-051).
 */
export function TaskDayScreen({ date }: { date: string }) {
  const today = useToday();
  if (date > today) return <PlanAheadScreen date={date} today={today} />;
  return <EarlierDayScreen date={date} today={today} />;
}

/**
 * A day ahead: add, change or remove what goes on it. Repeating tasks show
 * where they will land; logging opens when the day arrives.
 */
function PlanAheadScreen({ date, today }: { date: string; today: string }) {
  const styles = useStyles();
  const query = useTaskDay(date);
  const data = query.data;
  const leaf = calendarLeaf(date, today);
  const tomorrow = date === addDays(today, 1);
  const heading = tomorrow ? 'Tomorrow' : dayHeading(date, today);
  const stored = data?.tasks.filter((t) => !t.preview).length ?? 0;
  const add = () => router.push({ pathname: '/tasks/edit', params: { date } });
  return (
    <>
      <Stack.Screen options={{ title: heading }} />
      <Screen contentStyle={styles.content}>
        {query.isPending ? (
          <LoadingState />
        ) : query.isError || !data ? (
          <ErrorState body={userMessageOf(query.error)} onRetry={() => query.refetch()} />
        ) : (
          <>
            <View
              style={styles.top}
              accessible
              accessibilityRole="summary"
              accessibilityLabel={`${tomorrow ? 'Tomorrow, ' : ''}${leaf.spoken}. ${
                data.tasks.length > 0 ? `${data.tasks.length} planned` : 'Nothing planned yet'
              }`}
            >
              <CalendarLeaf band={leaf.month} body={leaf.day} ahead size="lg" />
              <View style={styles.topText}>
                <Text style={styles.weekday}>{leaf.title}</Text>
                <Text style={styles.title}>
                  {data.tasks.length > 0 ? `${data.tasks.length} planned` : 'Nothing yet'}
                </Text>
              </View>
            </View>
            {data.tasks.length > 0 ? (
              <Group style={styles.list}>
                {data.tasks.map((t) => (
                  <TaskRow
                    key={t.task.id}
                    item={t}
                    onPress={
                      t.preview
                        ? undefined
                        : () =>
                            router.push({
                              pathname: '/tasks/edit',
                              params: { taskId: t.task.id, date },
                            })
                    }
                  />
                ))}
              </Group>
            ) : null}
            <Group style={styles.list}>
              <Row label="Add a task" tone="accent" onPress={add} testID="task-plan-add" />
            </Group>
            <Text style={styles.caption}>
              {stored < data.tasks.length
                ? 'Tasks that repeat every day land here on the day. You log everything on the day.'
                : 'You log these on the day.'}
            </Text>
          </>
        )}
      </Screen>
    </>
  );
}

function EarlierDayScreen({ date, today }: { date: string; today: string }) {
  const styles = useStyles();
  const query = useTaskDay(date);
  const data = query.data;
  const leaf = calendarLeaf(date, today);
  return (
    <>
      <Stack.Screen options={{ title: dayHeading(date, today) }} />
      <Screen contentStyle={styles.content}>
        {query.isPending ? (
          <LoadingState />
        ) : query.isError || !data ? (
          <ErrorState body={userMessageOf(query.error)} onRetry={() => query.refetch()} />
        ) : (
          <>
            <View
              style={styles.summary}
              accessible
              accessibilityRole="summary"
              accessibilityLabel={`${daySummaryLine(data.summary)}. ${formatPercent(data.summary.fraction)} of the plan.`}
            >
              <View style={styles.top}>
                <CalendarLeaf
                  band={leaf.month}
                  body={leaf.day}
                  fraction={data.summary.fraction}
                  done={data.summary.allDone}
                  size="lg"
                />
                <View style={styles.topText}>
                  <Text style={styles.weekday}>{leaf.title}</Text>
                  <Text style={styles.title}>{daySummaryLine(data.summary)}</Text>
                </View>
              </View>
              <PlanBar tasks={data.tasks} height={10} />
              <Text style={styles.caption}>{formatPercent(data.summary.fraction)} of the plan</Text>
            </View>
            <Group>
              {data.tasks.map((t) => (
                <TaskRow
                  key={t.task.id}
                  item={t}
                  onPress={t.counter ? () => router.push(`/counter/${t.counter!.id}`) : undefined}
                />
              ))}
            </Group>
          </>
        )}
      </Screen>
    </>
  );
}

const useStyles = createStyles(({ color, type }) => ({
  content: { gap: space.lg },
  summary: {
    gap: space.sm,
    padding: space.lg,
    borderRadius: radius.card,
    backgroundColor: color.card,
  },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  topText: { flex: 1, gap: 2 },
  weekday: { ...type.secondary },
  title: { ...type.question, fontVariant: ['tabular-nums'] },
  caption: { ...type.secondary, fontVariant: ['tabular-nums'] },
  list: { backgroundColor: color.white },
}));
