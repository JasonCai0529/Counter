import { useQueryClient } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeArea } from '../../shared/components/SafeArea';

import type { DashboardReadModel } from '../../data/queries/readModels';
import { dayHeading } from '../../domain/period/format';
import { haptics } from '../../platform/haptics/haptics';
import { useDashboard, useTaskDay } from '../../services/queries';
import { useDb } from '../../services/DatabaseProvider';
import { refreshAfterWrites, useCounterServices } from '../../services/useCounterServices';
import {
  EmptyState,
  ErrorState,
  Group,
  IconButton,
  LoadingState,
  PrimaryButton,
  Row,
  Section,
  TextButton,
} from '../../shared/components';
import { formatEntryValue, plural } from '../../shared/formatting/numbers';
import { formatClock, formatLongDate } from '../../shared/formatting/time';
import { userMessageOf } from '../../shared/errors/AppError';
import { useNow } from '../../shared/hooks/useNow';
import { color, SCREEN_PADDING, space, type } from '../../shared/theme';
import { CounterTile } from './CounterTile';
import { TodayTasksCard } from './TodayTasksCard';

/** One plain sentence of semantically compatible evidence (no fake grand total). */
export function summarySentence(s: DashboardReadModel['summary']): string {
  const moved =
    s.progressedToday === 0
      ? 'Nothing recorded yet today.'
      : s.progressedToday === s.activeCount
        ? s.activeCount === 1
          ? 'Your Counter moved today.'
          : `All ${s.activeCount} Counters moved today.`
        : `${s.progressedToday} of ${s.activeCount} Counters moved today.`;
  const entries =
    s.entriesToday > 0 ? ` ${plural(s.entriesToday, 'entry', 'entries')} so far.` : '';
  const targets =
    s.targetedCount > 0 && s.targetsReached > 0
      ? s.targetedCount === 1
        ? ' Target reached.'
        : ` ${s.targetsReached} of ${s.targetedCount} targets reached.`
      : '';
  return `${moved}${entries}${targets}`;
}

export function DashboardScreen() {
  const query = useDashboard();
  const tasks = useTaskDay();
  const db = useDb();
  const qc = useQueryClient();
  const firstFocus = useRef(true);
  // Back from anywhere: re-read once pending writes land. Tiles must always
  // match their Counter; a few local reads cost far less than a stale tile.
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      void refreshAfterWrites(db, qc);
    }, [db, qc]),
  );
  const services = useCounterServices();
  const [reordering, setReordering] = useState(false);
  const [order, setOrder] = useState<string[]>([]);
  const data = query.data;
  const now = useNow();

  const header = (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <Text style={type.largeTitle} accessibilityRole="header">
          Counter
        </Text>
        <View style={styles.actions}>
          {data && data.counters.length > 1 ? (
            <TextButton
              label={reordering ? 'Done' : 'Edit order'}
              testID="reorder-toggle"
              onPress={async () => {
                if (reordering) {
                  try {
                    await services.reorder(order);
                  } catch {
                    // Order unchanged on failure; the query refetch shows the truth.
                  }
                }
                haptics.selection();
                // Snapshot the current order when entering reorder mode.
                if (!reordering && data) setOrder(data.counters.map((c) => c.counter.id));
                setReordering(!reordering);
              }}
            />
          ) : null}
          {!reordering ? (
            <IconButton
              icon="plus"
              onPress={() => router.push('/counter/new')}
              accessibilityLabel="Create a Counter"
              testID="create-counter"
            />
          ) : null}
        </View>
      </View>
      <Text style={styles.date}>{formatLongDate(now)}</Text>
    </View>
  );

  if (query.isPending) {
    return (
      <SafeArea style={styles.screen} edges={['top']}>
        {header}
        <LoadingState label="Loading Counters" />
      </SafeArea>
    );
  }
  if (query.isError || !data) {
    return (
      <SafeArea style={styles.screen} edges={['top']}>
        {header}
        <View style={styles.pad}>
          <ErrorState body={userMessageOf(query.error)} onRetry={() => query.refetch()} />
        </View>
      </SafeArea>
    );
  }

  const tasksCard =
    !reordering && tasks.data ? (
      <View style={styles.pad}>
        <TodayTasksCard day={tasks.data} onPress={() => router.push('/tasks')} />
      </View>
    ) : null;

  const byId = new Map(data.counters.map((c) => [c.counter.id, c]));
  const ordered = reordering
    ? order.map((id) => byId.get(id)).filter((c): c is NonNullable<typeof c> => !!c)
    : data.counters;

  const move = (index: number, delta: number) => {
    const next = [...order];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target]!, next[index]!];
    haptics.selection();
    setOrder(next);
  };

  return (
    <SafeArea style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {header}

        {data.counters.length === 0 ? (
          <View style={styles.pad}>
            <EmptyState
              title="What are you making progress on?"
              body="Create a Counter for anything you want to see add up — workouts, pages, practice minutes, applications."
              action={
                <PrimaryButton
                  label="Create your first Counter"
                  onPress={() => router.push('/counter/new')}
                  style={styles.emptyCta}
                />
              }
            />
          </View>
        ) : (
          <>
            {!reordering ? (
              <Text style={styles.summary} accessibilityRole="summary">
                {summarySentence(data.summary)}
              </Text>
            ) : (
              <Text style={styles.summary}>Move Counters into the order that matters to you.</Text>
            )}

            {tasksCard}

            {reordering ? (
              <View style={styles.pad}>
                <Group>
                  {ordered.map((c, i) => (
                    <Row
                      key={c.counter.id}
                      label={c.counter.title}
                      right={
                        <View style={styles.moveButtons}>
                          <IconButton
                            icon="arrowUp"
                            onPress={() => move(i, -1)}
                            disabled={i === 0}
                            accessibilityLabel={`Move ${c.counter.title} up`}
                          />
                          <IconButton
                            icon="arrowDown"
                            onPress={() => move(i, 1)}
                            disabled={i === ordered.length - 1}
                            accessibilityLabel={`Move ${c.counter.title} down`}
                          />
                        </View>
                      }
                    />
                  ))}
                </Group>
              </View>
            ) : (
              <View style={styles.grid}>
                {chunk(ordered, 2).map((pair, i) => (
                  <View key={i} style={styles.gridRow}>
                    {pair.map((c) => (
                      <CounterTile
                        key={c.counter.id}
                        item={c}
                        onPress={() => router.push(`/counter/${c.counter.id}`)}
                      />
                    ))}
                    {pair.length === 1 ? <View style={styles.gridSpacer} /> : null}
                  </View>
                ))}
              </View>
            )}

            {!reordering && data.recentActivity.length > 0 ? (
              <Section title="Recent activity" style={styles.pad}>
                <Group>
                  {data.recentActivity.map((a) => (
                    <Pressable
                      key={a.entryId}
                      onPress={() => router.push(`/counter/${a.counterId}`)}
                      accessibilityRole="button"
                      accessibilityLabel={`${a.title}, ${formatEntryValue(a.value, a.unit, a.goal)}, ${activityWhen(a.loggedAt, a.localDate, data.today)}`}
                      style={({ pressed }) => [
                        styles.activity,
                        pressed && { backgroundColor: color.pressed },
                      ]}
                    >
                      <Text style={styles.activityTitle} numberOfLines={1}>
                        {a.title}
                      </Text>
                      <Text style={styles.activityValue} numberOfLines={1}>
                        {formatEntryValue(a.value, a.unit, a.goal)}
                      </Text>
                      <Text style={styles.activityTime}>
                        {activityWhen(a.loggedAt, a.localDate, data.today)}
                      </Text>
                    </Pressable>
                  ))}
                </Group>
              </Section>
            ) : null}
          </>
        )}

        {data.counters.length === 0 ? tasksCard : null}

        {!reordering ? (
          <View style={styles.pad}>
            <Group>
              <Row
                label="Past Counters"
                value={data.pastCount > 0 ? String(data.pastCount) : undefined}
                chevron
                onPress={() => router.push('/past')}
                testID="past-link"
              />
              <Row
                label="Settings"
                chevron
                onPress={() => router.push('/settings')}
                testID="settings-link"
              />
            </Group>
          </View>
        ) : null}
      </ScrollView>
    </SafeArea>
  );
}

function activityWhen(loggedAt: number, localDate: string, today: string): string {
  return localDate === today ? formatClock(loggedAt) : dayHeading(localDate, today);
}

function chunk<T>(list: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += n) out.push(list.slice(i, i + n));
  return out;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.background },
  scroll: { paddingBottom: space.x4, gap: space.xl },
  header: { paddingHorizontal: SCREEN_PADDING, paddingTop: space.xs, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.xxs },
  date: { ...type.secondary },
  summary: {
    ...type.body,
    fontSize: 19,
    lineHeight: 26,
    fontWeight: '600',
    paddingHorizontal: SCREEN_PADDING,
    marginTop: -space.xs,
  },
  pad: { paddingHorizontal: SCREEN_PADDING },
  emptyCta: { alignSelf: 'stretch', marginTop: space.md },
  grid: { paddingHorizontal: SCREEN_PADDING, gap: space.sm },
  gridRow: { flexDirection: 'row', gap: space.sm },
  gridSpacer: { flex: 1 },
  moveButtons: { flexDirection: 'row' },
  activity: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    paddingHorizontal: space.md,
    gap: space.sm,
  },
  activityTitle: { ...type.bodyStrong, fontSize: 16, flex: 1.2 },
  activityValue: {
    fontSize: 15,
    fontWeight: '600',
    color: color.textPrimary,
    fontVariant: ['tabular-nums'],
    flex: 1,
  },
  activityTime: { ...type.caption, fontWeight: '500', fontVariant: ['tabular-nums'] },
});
